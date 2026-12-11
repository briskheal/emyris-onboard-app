import React, { useState, useEffect } from 'react';
import { Upload, CheckCircle, Download, Mail, Eye, X, AlertCircle, Save, Trash2, Bell, Sliders, Search } from 'lucide-react';
import * as XLSX from 'xlsx-js-style';
import html2canvas from 'html2canvas';
import { jsPDF } from 'jspdf';
import api from '../../api/client';
import SalarySlipTemplate from './SalarySlipTemplate';

const PayrunSystem: React.FC = () => {

    const [error, setError] = useState('');

    const [previews, setPreviews] = useState<any[]>([]);
    const [loadingPreview, setLoadingPreview] = useState(false);

    const [emailMessage, setEmailMessage] = useState('Please find attached your salary slip for this month.');
    const [preparedBy, setPreparedBy] = useState('Medorn HRMS Software');
    const [sanctionedBy, setSanctionedBy] = useState('Rishita Dash');
    const [logoId, setLogoId] = useState<string | null>(null);
    const [signatureId, setSignatureId] = useState<string | null>(null);
    const [sendingEmails, setSendingEmails] = useState(false);
    const [mailProgress, setMailProgress] = useState<{ sent: number; total: number; currentName?: string; failed: number } | null>(null);
    const [emailSuccess, setEmailSuccess] = useState('');
    const [finalizing, setFinalizing] = useState(false);
    const [wiping, setWiping] = useState(false);
    const [savingRowKey, setSavingRowKey] = useState<string | null>(null);
    
    const [payrunMonth, setPayrunMonth] = useState(new Date().toLocaleString('default', { month: 'long' }));
    const [payrunYear, setPayrunYear] = useState(new Date().getFullYear().toString());
    const [showMonthPicker, setShowMonthPicker] = useState(false);

    const [generatingPdf, setGeneratingPdf] = useState<string | null>(null);
    const [previewData, setPreviewData] = useState<any | null>(null);
    const [isFinalized, setIsFinalized] = useState(false);
    const [epfPolicy, setEpfPolicy] = useState<any>({
        effectiveMonth: 'November',
        effectiveYear: '2026',
        newCap: 3000,
        oldCap: 1800,
        circularRef: 'EPFO S.O. 5109(E)',
        noticeDismissed: false
    });
    const [activePfCap, setActivePfCap] = useState<number>(3000);
    const [showEpfModal, setShowEpfModal] = useState(false);
    const [showMailConfig, setShowMailConfig] = useState(false);
    const [empSearch, setEmpSearch] = useState('');
    const [savingEpfPolicy, setSavingEpfPolicy] = useState(false);
    const [draftEpfMonth, setDraftEpfMonth] = useState('November');
    const [draftEpfYear, setDraftEpfYear] = useState('2026');
    const [draftNewCap, setDraftNewCap] = useState('3000');
    const [draftOldCap, setDraftOldCap] = useState('1800');

    useEffect(() => {
        fetchPreview(false);
    }, [payrunMonth, payrunYear]);

    
    const handleSyncCRM = () => {
        if (isFinalized) {
            alert('This month is finalized and locked. Click "Reset Month" if you need to recalculate.');
            return;
        }
        fetchPreview(true);
    };

    const fetchPreview = async (forceCsv = false) => {
        setLoadingPreview(true);
        setError('');
        try {
            const res = await api.get(`/admin/payrun-preview?month=${payrunMonth}&year=${payrunYear}&forceCsv=${forceCsv}`);
            if (res.data.success) {
                setIsFinalized(!!res.data.loadedFromDb);
                if (res.data.epfPolicy) {
                    setEpfPolicy(res.data.epfPolicy);
                    setDraftEpfMonth(res.data.epfPolicy.effectiveMonth || 'November');
                    setDraftEpfYear(String(res.data.epfPolicy.effectiveYear || '2026'));
                    setDraftNewCap(String(res.data.epfPolicy.newCap ?? 3000));
                    setDraftOldCap(String(res.data.epfPolicy.oldCap ?? 1800));
                }
                if (res.data.pfCap !== undefined) {
                    setActivePfCap(Number(res.data.pfCap));
                }
                const initializedPreviews = res.data.previews.map((p: any) => {
                    const salDed = p.salDed !== undefined ? Math.round(parseFloat(p.salDed)) : 0;
                    const expense = p.expense !== undefined ? Math.round(parseFloat(p.expense)) : 0;
                    const ptDed = p.ptDed !== undefined ? Math.round(parseFloat(p.ptDed)) : 0;
                    const pfDed = p.pfDed !== undefined ? Math.round(parseFloat(p.pfDed)) : 0;
                    const loanDed = p.loanDed !== undefined ? Math.round(parseFloat(p.loanDed)) : 0;
                    const advDed = p.advDed !== undefined ? Math.round(parseFloat(p.advDed)) : 0;
                    const baseNetSalary = Math.round(parseFloat(p.baseNetSalary) || 0);
                    
                    let finalNet = (p.rowSaved || p.manualFinalSalary || res.data.loadedFromDb) && p.finalSalary !== undefined
                        ? Math.round(parseFloat(p.finalSalary) || 0)
                        : Math.round(baseNetSalary - ptDed - pfDed - salDed - loanDed - advDed + expense);

                    return {
                        ...p,
                        baseNetSalary,
                        ptDed,
                        pfDed,
                        loanDed,
                        advDed,
                        penaltyDays: p.penaltyDays !== undefined ? p.penaltyDays : 0,
                        salDed,
                        expense,
                        finalSalary: finalNet,
                        sendEmail: p.sendEmail !== undefined ? p.sendEmail : true
                    };
                });
                setPreviews(initializedPreviews);
                if (res.data.mailConfig) {
                    if (res.data.mailConfig.emailMessage) setEmailMessage(res.data.mailConfig.emailMessage);
                    if (res.data.mailConfig.preparedBy) setPreparedBy(res.data.mailConfig.preparedBy);
                    if (res.data.mailConfig.sanctionedBy) setSanctionedBy(res.data.mailConfig.sanctionedBy);
                    if (res.data.mailConfig.logoId) setLogoId(res.data.mailConfig.logoId);
                    if (res.data.mailConfig.signatureId) setSignatureId(res.data.mailConfig.signatureId);
                }
            } else {
                setError(res.data.error || 'Failed to fetch preview');
            }
        } catch (err: any) {
            setError(err.response?.data?.error || 'Failed to fetch payrun preview.');
        } finally {
            setLoadingPreview(false);
        }
    };

    const saveMailConfig = async () => {
        try {
            const res = await api.post('/admin/save-payrun-config', { emailMessage, preparedBy, sanctionedBy });
            if (res.data.success) {
                alert('Mail configuration saved securely.');
            } else {
                alert('Failed to save configuration: ' + res.data.error);
            }
        } catch (err: any) {
            alert('Failed to save configuration. Please try again.');
        }
    };

    const handleAttendanceChange = (index: number, field: 'present' | 'absent' | 'leave' | 'holiday', valStr: string) => {
        const isBlank = valStr.trim() === '';
        const rawVal = parseFloat(valStr);
        const val = isBlank ? 0 : (isNaN(rawVal) ? 0 : Math.max(0, rawVal));
        const updated = [...previews];
        const p = { ...updated[index] };
        const totalMonthDays = parseFloat(p.totalMonthDays) || 31;

        if (!p.origBreakup && p.calcBreakup && (parseFloat(p.payableDays) || 0) > 0) {
            const oldFactor = parseFloat(p.payableDays) / totalMonthDays;
            if (oldFactor > 0) {
                p.origBreakup = {
                    basic: Math.round((parseFloat(p.calcBreakup.basic) || 0) / oldFactor),
                    hra: Math.round((parseFloat(p.calcBreakup.hra) || 0) / oldFactor),
                    conveyance: Math.round((parseFloat(p.calcBreakup.conveyance) || 0) / oldFactor),
                    medical: Math.round((parseFloat(p.calcBreakup.medical) || 0) / oldFactor),
                    lta: Math.round((parseFloat(p.calcBreakup.lta) || 0) / oldFactor),
                    edu: Math.round((parseFloat(p.calcBreakup.edu) || 0) / oldFactor),
                    special: Math.round((parseFloat(p.calcBreakup.special) || 0) / oldFactor),
                };
            }
        }

        const clampedVal = Math.min(totalMonthDays, val);
        p[field] = isBlank ? '' : clampedVal;

        if (field === 'absent') {
            p.present = Math.max(0, totalMonthDays - (clampedVal + (parseFloat(p.leave) || 0) + (parseFloat(p.holiday) || 0)));
        } else {
            const nonAbsent = (parseFloat(p.present) || 0) + (parseFloat(p.leave) || 0) + (parseFloat(p.holiday) || 0);
            p.absent = Math.max(0, totalMonthDays - nonAbsent);
        }

        const payableDays = Math.min(totalMonthDays, Math.max(0, totalMonthDays - (parseFloat(p.absent) || 0)));
        p.payableDays = payableDays;

        const factor = totalMonthDays > 0 ? payableDays / totalMonthDays : 0;

        if (p.origBreakup) {
            const ob = p.origBreakup;
            const newBreakup = {
                basic: Math.round((parseFloat(ob.basic) || 0) * factor),
                hra: Math.round((parseFloat(ob.hra) || 0) * factor),
                conveyance: Math.round((parseFloat(ob.conveyance) || 0) * factor),
                medical: Math.round((parseFloat(ob.medical) || 0) * factor),
                lta: Math.round((parseFloat(ob.lta) || 0) * factor),
                edu: Math.round((parseFloat(ob.edu) || 0) * factor),
                special: Math.round((parseFloat(ob.special) || 0) * factor),
            };
            p.calcBreakup = newBreakup;
            p.baseNetSalary = Object.values(newBreakup).reduce((a: number, b: number) => a + b, 0);
        } else if (p.originalGross !== undefined) {
            p.baseNetSalary = Math.round((parseFloat(p.originalGross) || 0) * factor);
        }

        if (p.applyPt !== false) {
            if (p.baseNetSalary > 20000) p.ptDed = 200;
            else if (p.baseNetSalary > 15000) p.ptDed = 150;
            else p.ptDed = 0;
        }
        if (p.applyPf !== false && p.calcBreakup) {
            const pfVal = Math.round((parseFloat(p.calcBreakup.basic) || 0) * 0.12);
            const cap = p.pfCap !== undefined ? Number(p.pfCap) : activePfCap;
            p.pfDed = pfVal > cap ? cap : pfVal;
        }

        p.salDed = Math.round((parseFloat(p.penaltyDays) || 0) * (parseFloat(p.dailyRate) || 0));
        p.finalSalary = Math.round(
            (parseFloat(p.baseNetSalary) || 0) -
            (parseFloat(p.salDed) || 0) -
            (parseFloat(p.ptDed) || 0) -
            (parseFloat(p.pfDed) || 0) -
            (parseFloat(p.loanDed) || 0) -
            (parseFloat(p.advDed) || 0) +
            (parseFloat(p.expense) || 0)
        );

        updated[index] = p;
        setPreviews(updated);
    };

    const saveEpfPolicy = async () => {
        setSavingEpfPolicy(true);
        try {
            const res = await api.post('/admin/save-epf-policy', {
                effectiveMonth: draftEpfMonth,
                effectiveYear: draftEpfYear,
                newCap: parseFloat(draftNewCap) || 3000,
                oldCap: parseFloat(draftOldCap) || 1800,
                noticeDismissed: true
            });
            if (res.data.success) {
                setEpfPolicy(res.data.epfPolicy);
                setShowEpfModal(false);
                await fetchPreview(false);
            } else {
                alert(res.data.error || 'Failed to save EPF policy');
            }
        } catch (err: any) {
            alert(err.response?.data?.error || 'Failed to save EPF policy');
        } finally {
            setSavingEpfPolicy(false);
        }
    };

    const dismissPolicyNotice = async () => {
        setEpfPolicy((prev: any) => ({ ...prev, noticeDismissed: true }));
        try {
            await api.post('/admin/save-epf-policy', { noticeDismissed: true });
        } catch (e) {}
    };

    const handlePenaltyChange = (index: number, valStr: string) => {
        const isBlank = valStr.trim() === '';
        const raw = parseFloat(valStr);
        const numVal = isBlank ? 0 : (isNaN(raw) ? 0 : raw);
        const updated = [...previews];
        const p = { ...updated[index] };
        p.penaltyDays = isBlank ? '' : numVal;
        p.salDed = Math.round(numVal * parseFloat(p.dailyRate || 0));
        const pf = p.pfDed === '' ? 0 : (parseFloat(p.pfDed) || 0);
        const pt = p.ptDed === '' ? 0 : (parseFloat(p.ptDed) || 0);
        const sd = p.salDed === '' ? 0 : (parseFloat(p.salDed) || 0);
        const ld = p.loanDed === '' ? 0 : (parseFloat(p.loanDed) || 0);
        const ad = p.advDed === '' ? 0 : (parseFloat(p.advDed) || 0);
        const ex = p.expense === '' ? 0 : (parseFloat(p.expense) || 0);
        p.finalSalary = Math.round((parseFloat(p.baseNetSalary) || 0) - sd - pt - pf - ld - ad + ex);
        p.isDirty = true;
        p.rowSaved = false;
        updated[index] = p;
        setPreviews(updated);
    };

    const handlePTChange = (index: number, valStr: string) => {
        const isBlank = valStr.trim() === '';
        const raw = parseFloat(valStr);
        const numVal = isBlank ? 0 : (isNaN(raw) ? 0 : Math.round(raw));
        const updated = [...previews];
        const p = { ...updated[index] };
        p.ptDed = isBlank ? '' : numVal;
        
        const pf = p.pfDed === '' ? 0 : (parseFloat(p.pfDed) || 0);
        const pt = p.ptDed === '' ? 0 : (parseFloat(p.ptDed) || 0);
        const sd = p.salDed === '' ? 0 : (parseFloat(p.salDed) || 0);
        const ld = p.loanDed === '' ? 0 : (parseFloat(p.loanDed) || 0);
        const ad = p.advDed === '' ? 0 : (parseFloat(p.advDed) || 0);
        const ex = p.expense === '' ? 0 : (parseFloat(p.expense) || 0);
        p.finalSalary = Math.round((parseFloat(p.baseNetSalary) || 0) - sd - pt - pf - ld - ad + ex);
        p.isDirty = true;
        p.rowSaved = false;
        updated[index] = p;
        setPreviews(updated);
    };

    const handlePFChange = (index: number, valStr: string) => {
        const isBlank = valStr.trim() === '';
        const raw = parseFloat(valStr);
        const numVal = isBlank ? 0 : (isNaN(raw) ? 0 : Math.round(raw));
        const updated = [...previews];
        const p = { ...updated[index] };
        p.pfDed = isBlank ? '' : numVal;
        
        const pf = p.pfDed === '' ? 0 : (parseFloat(p.pfDed) || 0);
        const pt = p.ptDed === '' ? 0 : (parseFloat(p.ptDed) || 0);
        const sd = p.salDed === '' ? 0 : (parseFloat(p.salDed) || 0);
        const ld = p.loanDed === '' ? 0 : (parseFloat(p.loanDed) || 0);
        const ad = p.advDed === '' ? 0 : (parseFloat(p.advDed) || 0);
        const ex = p.expense === '' ? 0 : (parseFloat(p.expense) || 0);
        p.finalSalary = Math.round((parseFloat(p.baseNetSalary) || 0) - sd - pt - pf - ld - ad + ex);
        p.isDirty = true;
        p.rowSaved = false;
        updated[index] = p;
        setPreviews(updated);
    };

    const handleExpenseChange = (index: number, valStr: string) => {
        const isBlank = valStr.trim() === '';
        const raw = parseFloat(valStr);
        const numVal = isBlank ? 0 : (isNaN(raw) ? 0 : Math.round(raw));
        const updated = [...previews];
        const p = { ...updated[index] };
        p.expense = isBlank ? '' : numVal;
        
        const pf = p.pfDed === '' ? 0 : (parseFloat(p.pfDed) || 0);
        const pt = p.ptDed === '' ? 0 : (parseFloat(p.ptDed) || 0);
        const sd = p.salDed === '' ? 0 : (parseFloat(p.salDed) || 0);
        const ld = p.loanDed === '' ? 0 : (parseFloat(p.loanDed) || 0);
        const ad = p.advDed === '' ? 0 : (parseFloat(p.advDed) || 0);
        const ex = p.expense === '' ? 0 : (parseFloat(p.expense) || 0);
        p.finalSalary = Math.round((parseFloat(p.baseNetSalary) || 0) - sd - pt - pf - ld - ad + ex);
        p.isDirty = true;
        p.rowSaved = false;
        updated[index] = p;
        setPreviews(updated);
    };

    const handleSalAdvnChange = (index: number, valStr: string) => {
        const isBlank = valStr.trim() === '';
        const raw = parseFloat(valStr);
        const numVal = isBlank ? 0 : (isNaN(raw) ? 0 : Math.round(raw));
        const updated = [...previews];
        const p = { ...updated[index] };
        p.advDed = isBlank ? '' : numVal;
        
        const pf = p.pfDed === '' ? 0 : (parseFloat(p.pfDed) || 0);
        const pt = p.ptDed === '' ? 0 : (parseFloat(p.ptDed) || 0);
        const sd = p.salDed === '' ? 0 : (parseFloat(p.salDed) || 0);
        const ld = p.loanDed === '' ? 0 : (parseFloat(p.loanDed) || 0);
        const ad = p.advDed === '' ? 0 : (parseFloat(p.advDed) || 0);
        const ex = p.expense === '' ? 0 : (parseFloat(p.expense) || 0);
        p.finalSalary = Math.round((parseFloat(p.baseNetSalary) || 0) - sd - pt - pf - ld - ad + ex);
        p.isDirty = true;
        p.rowSaved = false;
        updated[index] = p;
        setPreviews(updated);
    };

    const handleFinalSalaryChange = (index: number, valStr: string) => {
        const isBlank = valStr.trim() === '';
        const raw = parseFloat(valStr);
        const val = isBlank ? '' : (isNaN(raw) ? 0 : Math.round(raw));
        const updated = [...previews];
        const p = { ...updated[index] };
        p.finalSalary = val;
        p.manualFinalSalary = true;
        p.isDirty = true;
        p.rowSaved = false;
        updated[index] = p;
        setPreviews(updated);
    };

    const handleFieldBlur = (index: number, field: string) => {
        const updated = [...previews];
        const p = { ...updated[index] };
        if (p[field] === '' || p[field] === undefined || p[field] === null) {
            p[field] = 0;
            updated[index] = p;
            setPreviews(updated);
        }
    };

    const saveRow = async (index: number) => {
        const row = previews[index];
        const key = row.empCode || row.email || String(index);
        setSavingRowKey(key);
        try {
            const res = await api.post('/admin/save-payrun-row', {
                month: payrunMonth,
                year: payrunYear,
                row
            });
            if (res.data.success) {
                const updated = [...previews];
                updated[index] = { ...updated[index], isDirty: false, rowSaved: true };
                setPreviews(updated);
            } else {
                alert(res.data.error || 'Failed to save row.');
            }
        } catch (err: any) {
            alert(err.response?.data?.error || 'Failed to save row.');
        } finally {
            setSavingRowKey(null);
        }
    };

    const handleEmailToggle = (index: number, checked: boolean) => {
        const updated = [...previews];
        updated[index].sendEmail = checked;
        setPreviews(updated);
    };

    const handleSelectAll = (checked: boolean) => {
        const updated = previews.map(p => ({ ...p, sendEmail: checked }));
        setPreviews(updated);
    };

    const isAllSelected = previews.length > 0 && previews.every(p => p.sendEmail);

    const exportToExcel = () => {
        if (previews.length === 0) return;
        const exportData = previews.map(p => ({
            "Employee Name": p.empName,
            "Employee Code": p.empCode,
            "Total Days in Month": p.totalMonthDays,
            "Total Days Present": p.present,
            "Total Holidays": p.holiday,
            "Total Leave": p.leave,
            "Total Absent": p.absent,
            "Total Earnings": p.baseNetSalary,
            "Sal Ded": parseFloat(p.salDed) || 0,
            "PT Ded": p.ptDed || 0,
            "PF Ded": p.pfDed || 0,
            "Loan Ded": p.loanDed || 0,
            "Adv Ded": p.advDed || 0,
            "Expense": p.expense || 0,
            "Net Payable Salary": parseFloat(p.finalSalary)
        }));

        const ws = XLSX.utils.json_to_sheet(exportData);
        
        // Add styling to header row
        const range = XLSX.utils.decode_range(ws['!ref'] as string);
        for (let C = range.s.c; C <= range.e.c; ++C) {
            const cell_address = {c: C, r: 0}; // Row 0 is the header
            const cell_ref = XLSX.utils.encode_cell(cell_address);
            if (ws[cell_ref]) {
                ws[cell_ref].s = {
                    fill: { fgColor: { rgb: "3B82F6" } },
                    font: { color: { rgb: "FFFFFF" }, bold: true }
                };
            }
        }

        const wb = XLSX.utils.book_new();
        XLSX.utils.book_append_sheet(wb, ws, "Payrun Report");
        XLSX.writeFile(wb, `Payrun_Report_${new Date().toISOString().split('T')[0]}.xlsx`);
    };

    const generatePdfBase64 = async (empCode: string) => {
        const element = document.getElementById(`salary-slip-${empCode}`);
        if (!element) throw new Error("Template not found");
        
        const originalParent = element.parentElement;
        document.body.appendChild(element);
        
        element.style.display = 'block';
        element.style.position = 'absolute';
        element.style.top = '0';
        element.style.left = '0';
        element.style.zIndex = '-9999';
        
        try {
            const canvas = await html2canvas(element, { scale: 2, useCORS: true, logging: false });
            const imgData = canvas.toDataURL('image/jpeg', 0.92);
            const pdf = new jsPDF('p', 'mm', 'a4');
            const pdfWidth = pdf.internal.pageSize.getWidth();
            const pdfHeight = (canvas.height * pdfWidth) / canvas.width;
            
            pdf.addImage(imgData, 'JPEG', 0, 0, pdfWidth, pdfHeight);
            return pdf.output('datauristring');
        } finally {
            element.style.display = 'none';
            if (originalParent) {
                originalParent.appendChild(element);
            }
        }
    };

    const downloadPdf = async (p: any) => {
        setGeneratingPdf(p.empCode);
        try {
            const pdfBase64 = await generatePdfBase64(p.empCode);
            const a = document.createElement('a');
            a.href = pdfBase64;
            a.download = `Salary_Slip_${p.empName.replace(/\s+/g, '_')}.pdf`;
            document.body.appendChild(a);
            a.click();
            document.body.removeChild(a);
        } catch (e) {
            console.error(e);
            alert("Failed to download PDF");
        } finally {
            setGeneratingPdf(null);
        }
    };

    const sendEmails = async () => {
        const targets = previews.filter(p => p.sendEmail);
        if (targets.length === 0) {
            setError("No employees selected for processing.");
            return;
        }

        setSendingEmails(true);
        setError('');
        setEmailSuccess('');

        try {
            let sentCount = 0;
            const failedList: string[] = [];

            for (let i = 0; i < targets.length; i++) {
                const p = targets[i];
                if (!p.email) {
                    failedList.push(`${p.empName} (no email)`);
                    continue;
                }
                setMailProgress({ sent: sentCount, total: targets.length, currentName: p.empName, failed: failedList.length });
                setEmailSuccess(`Sending ${i + 1} / ${targets.length} (${p.empName})...`);
                try {
                    const pdfBase64 = await generatePdfBase64(p.empCode);
                    const res = await api.post('/admin/email-payslips', {
                        emails: [{ email: p.email, empName: p.empName, pdfBase64 }],
                        message: emailMessage,
                        month: payrunMonth,
                        year: payrunYear
                    });
                    if (res.data.success) {
                        sentCount += (res.data.count || 1);
                    } else {
                        failedList.push(`${p.empName}: ${res.data.error || 'Error'}`);
                    }
                    setMailProgress({ sent: sentCount, total: targets.length, currentName: p.empName, failed: failedList.length });
                } catch (itemErr: any) {
                    console.error(`Failed sending to ${p.empName}:`, itemErr);
                    failedList.push(`${p.empName}: ${itemErr.response?.data?.error || itemErr.message || 'Failed'}`);
                    setMailProgress({ sent: sentCount, total: targets.length, currentName: p.empName, failed: failedList.length });
                }
            }

            if (sentCount > 0) {
                setEmailSuccess(`Successfully sent ${sentCount} email(s)!`);
            } else {
                setEmailSuccess('');
            }
            if (failedList.length > 0) {
                setError(`Failed for ${failedList.length} employee(s): ${failedList.join('; ')}`);
            }
        } catch (err: any) {
            console.error(err);
            setError(err.response?.data?.error || 'Failed to send emails due to an error.');
        } finally {
            setSendingEmails(false);
        }
    };

    const finalizePayrun = async () => {
        if (!confirm(`Are you sure you want to finalize the payrun for ${payrunMonth} ${payrunYear}? This will permanently save the data for annual reports. Any existing saved data for this month will be overwritten.`)) {
            return;
        }
        
        setFinalizing(true);
        setError('');
        setEmailSuccess('');

        try {
            const res = await api.post('/admin/finalize-payrun', {
                month: payrunMonth,
                year: payrunYear,
                previews
            });

            if (res.data.success) {
                setEmailSuccess(`Successfully finalized payrun for ${payrunMonth} ${payrunYear}!`);
                setIsFinalized(true);
            } else {
                setError(res.data.error || 'Failed to finalize payrun.');
            }
        } catch (err: any) {
            console.error(err);
            setError(err.response?.data?.error || 'Failed to finalize payrun due to an error.');
        } finally {
            setFinalizing(false);
        }
    };

    const wipePayrun = async () => {
        if (!confirm(`Are you sure you want to reset ALL finalized payslips and saved row edits for ${payrunMonth} ${payrunYear}?`)) return;
        if (!confirm(`FINAL CONFIRMATION: This will permanently erase ${payrunMonth} ${payrunYear} payroll data and unlock all rows. Click OK to confirm Reset.`)) return;
        setWiping(true);
        setError('');
        
        setEmailSuccess('');
        try {
            const res = await api.post('/admin/wipe-payrun', {
                month: payrunMonth,
                year: payrunYear
            });
            if (res.data.success) {
                setEmailSuccess(`Successfully reset payrun data for ${payrunMonth} ${payrunYear}!`);
                setIsFinalized(false);
                if (res.data.zeroedPreviews) {
                    setPreviews(res.data.zeroedPreviews);
                } else {
                    setPreviews([]); 
                }
            } else {
                setError(res.data.error || 'Failed to wipe payrun.');
            }
        } catch (err: any) {
            console.error(err);
            setError(err.response?.data?.error || 'Failed to wipe payrun due to an error.');
        } finally {
            setWiping(false);
        }
    };

    return (
        <div style={{ padding: '0', width: '100%', maxWidth: '100%', margin: '0' }}>
            <div style={{ padding: '0', background: 'transparent', border: 'none' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.65rem', width: '100%', paddingBottom: '6px', borderBottom: '1px solid #334155' }}>
                    <h2 style={{ fontSize: '0.92rem', fontWeight: '700', margin: '0', letterSpacing: '0.01em' }}>Payrun & Attendance Module</h2>
                </div>

                {error && (
                    <div style={{ padding: '1rem', background: '#ffebee', color: '#c62828', borderRadius: '4px', marginBottom: '1rem', display: 'flex', alignItems: 'center' }}>
                        <AlertCircle size={18} style={{ marginRight: '8px' }} />
                        {error}
                    </div>
                )}
                {emailSuccess && (
                    <div style={{ padding: '1rem', background: '#e8f5e9', color: '#2e7d32', borderRadius: '4px', marginBottom: '1rem', display: 'flex', alignItems: 'center' }}>
                        <CheckCircle size={18} style={{ marginRight: '8px' }} />
                        {emailSuccess}
                    </div>
                )}

                <div style={{ display: 'flex', gap: '10px', alignItems: 'center', justifyContent: 'center', marginBottom: '0.75rem', flexWrap: 'wrap', background: 'rgba(15, 23, 42, 0.4)', padding: '6px 12px', borderRadius: '6px', border: '1px solid rgba(148, 163, 184, 0.15)' }}>
                    <div style={{ position: 'relative' }}>
                    <div 
                      className="form-control" 
                      style={{ width: '115px', cursor: 'pointer', display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '0.85rem', padding: '5px 8px', userSelect: 'none', background: '#0f172a', color: '#fff', border: '1px solid #334155', borderRadius: '6px' }}
                      onClick={() => setShowMonthPicker(!showMonthPicker)}
                    >
                      <span>{payrunMonth}</span>
                      <span style={{ fontSize: '0.7rem', color: '#94a3b8' }}>▼</span>
                    </div>
                    {showMonthPicker && (
                      <div style={{
                        position: 'absolute', top: '100%', left: 0, marginTop: '4px', padding: '12px',
                        background: '#1e293b', border: '1px solid #334155', borderRadius: '8px',
                        boxShadow: '0 10px 25px rgba(0,0,0,0.5)', zIndex: 100, width: '250px'
                      }}>
                        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '6px' }}>
                          {['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'].map(m => {
                            const isSel = payrunMonth === m;
                            return (
                              <div 
                                key={m}
                                onClick={() => { setPayrunMonth(m); setShowMonthPicker(false); }}
                                style={{
                                  textAlign: 'center', padding: '8px 4px', borderRadius: '6px', cursor: 'pointer',
                                  background: isSel ? 'var(--primary)' : 'rgba(255, 255, 255, 0.05)',
                                  color: isSel ? '#fff' : '#cbd5e1',
                                  fontSize: '0.85rem', transition: 'all 0.2s', fontWeight: isSel ? 'bold' : 'normal'
                                }}
                              >
                                {m.substring(0, 3)}
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    )}
                  </div>
                    <select className="form-control" value={payrunYear} onChange={e => setPayrunYear(e.target.value)} style={{ width: 'auto', fontSize: '0.85rem', padding: '5px 8px' }}>
                        {[2023, 2024, 2025, 2026, 2027, 2028].map(y => <option key={y} value={y}>{y}</option>)}
                    </select>
                    {isFinalized && (
                        <div style={{ display: 'flex', alignItems: 'center', backgroundColor: '#10b981', color: 'white', padding: '5px 10px', borderRadius: '6px', fontWeight: 'bold', fontSize: '0.8rem' }}>
                            <CheckCircle size={16} style={{ marginRight: '6px' }} />
                            FINALIZED
                        </div>
                    )}
                    <button onClick={handleSyncCRM} disabled={loadingPreview || isFinalized} title={isFinalized ? 'Month is finalized and locked. Reset Month to unlock.' : 'Sync unedited rows with live CRM'} className="btn btn-primary" style={{ padding: '6px 14px', fontSize: '0.85rem', fontWeight: 'bold', backgroundColor: isFinalized ? '#334155' : '#3b82f6', opacity: isFinalized ? 0.6 : 1, cursor: isFinalized ? 'not-allowed' : 'pointer', color: '#fff', border: 'none', borderRadius: '6px', whiteSpace: 'nowrap', display: 'flex', alignItems: 'center' }}>
                        <Upload size={16} style={{ marginRight: '8px' }} />
                        {loadingPreview ? 'Syncing...' : 'Sync with CRM'}
                    </button>
                    <button className="btn" style={{ padding: '6px 14px', fontSize: '0.85rem', fontWeight: 'bold', backgroundColor: '#f8f9fa', color: '#333', border: '1px solid #ddd', borderRadius: '6px', display: 'flex', alignItems: 'center' }} onClick={exportToExcel}>
                        <Download size={16} style={{ marginRight: '8px' }}/> Export Excel
                    </button>
                    <button
                        type="button"
                        onClick={() => setShowEpfModal(true)}
                        style={{
                            padding: '6px 12px',
                            fontSize: '0.82rem',
                            fontWeight: 'bold',
                            backgroundColor: 'rgba(14, 165, 233, 0.14)',
                            color: '#38bdf8',
                            border: '1px solid rgba(56, 189, 248, 0.35)',
                            borderRadius: '6px',
                            display: 'flex',
                            alignItems: 'center',
                            gap: '6px',
                            cursor: 'pointer',
                            whiteSpace: 'nowrap'
                        }}
                        title="Configure EPF effective month, year, and wage ceiling cap"
                    >
                        <Sliders size={14} />
                        <span>EPF w.e.f. {String(epfPolicy.effectiveMonth || 'Nov').slice(0, 3)} {epfPolicy.effectiveYear} (Max ₹{activePfCap})</span>
                    </button>
                </div>

                {!epfPolicy.noticeDismissed && (
                    <div style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: '12px',
                        padding: '8px 12px',
                        marginBottom: '0.75rem',
                        borderRadius: '6px',
                        background: 'rgba(245, 158, 11, 0.1)',
                        border: '1px solid rgba(245, 158, 11, 0.35)',
                        color: '#fde68a',
                        fontSize: '0.8rem',
                        flexWrap: 'wrap'
                    }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                            <Bell size={15} style={{ color: '#fbbf24', flexShrink: 0 }} />
                            <span>
                                <strong>Policy Circular ({epfPolicy.circularRef || 'EPFO S.O. 5109(E)'}):</strong> Statutory PF wage ceiling increased to ₹25,000 Basic (max ₹{epfPolicy.newCap}/mo). Effective w.e.f. <strong>{epfPolicy.effectiveMonth} {epfPolicy.effectiveYear}</strong>.
                            </span>
                        </div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                            <button
                                onClick={() => setShowEpfModal(true)}
                                style={{ background: '#fbbf24', color: '#0f172a', border: 'none', borderRadius: '4px', padding: '3px 9px', fontSize: '0.75rem', fontWeight: 'bold', cursor: 'pointer' }}
                            >
                                Change w.e.f.
                            </button>
                            <button
                                onClick={dismissPolicyNotice}
                                style={{ background: 'transparent', color: '#cbd5e1', border: '1px solid rgba(148, 163, 184, 0.3)', borderRadius: '4px', padding: '3px 8px', fontSize: '0.75rem', cursor: 'pointer' }}
                            >
                                Dismiss
                            </button>
                        </div>
                    </div>
                )}

                {previews.length > 0 && (
                    <>
                        <div className="table-responsive" style={{ marginBottom: '1rem', overflow: 'visible', border: '1px solid rgba(148, 163, 184, 0.18)', borderRadius: '6px' }}>
                            <table className="data-table" style={{ width: '100%', borderCollapse: 'separate', borderSpacing: 0 }}>
                                <thead>
                                    <tr>
                                        <th style={{ width: '38px', textAlign: 'center' }}>
                                            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
                                                <input 
                                                    type="checkbox" 
                                                    checked={isAllSelected} 
                                                    onChange={(e) => handleSelectAll(e.target.checked)} 
                                                    style={{ cursor: 'pointer', transform: 'scale(1.2)' }}
                                                />
                                                <span style={{ fontSize: '10px', marginTop: '4px' }}>All</span>
                                            </div>
                                        </th>
                                        <th style={{ minWidth: '215px' }}>
                                            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px' }}>
                                                <span style={{ whiteSpace: 'nowrap' }}>Employee Details</span>
                                                <div style={{ position: 'relative', display: 'flex', alignItems: 'center', flex: 1, maxWidth: '145px' }}>
                                                    <Search size={12} style={{ position: 'absolute', left: '7px', color: '#94a3b8', pointerEvents: 'none' }} />
                                                    <input
                                                        type="text"
                                                        value={empSearch}
                                                        onChange={(e) => setEmpSearch(e.target.value)}
                                                        placeholder="Search..."
                                                        style={{
                                                            width: '100%',
                                                            padding: '3px 18px 3px 22px',
                                                            fontSize: '0.72rem',
                                                            fontWeight: 'normal',
                                                            textTransform: 'none',
                                                            background: '#0f172a',
                                                            color: '#e2e8f0',
                                                            border: '1px solid #334155',
                                                            borderRadius: '5px',
                                                            outline: 'none'
                                                        }}
                                                    />
                                                    {empSearch && (
                                                        <button
                                                            type="button"
                                                            onClick={() => setEmpSearch('')}
                                                            title="Clear search"
                                                            style={{ position: 'absolute', right: '4px', background: 'none', border: 'none', color: '#94a3b8', cursor: 'pointer', padding: 0, display: 'flex' }}
                                                        >
                                                            <X size={11} />
                                                        </button>
                                                    )}
                                                </div>
                                            </div>
                                        </th>
                                        <th style={{ textAlign: 'center', minWidth: '175px' }}>Attendance (P/A/L/H)</th>
                                        <th style={{ textAlign: 'center', width: '74px' }}>PT Ded</th>
                                        <th style={{ textAlign: 'center', width: '74px' }}>PF Ded</th>
                                        <th style={{ textAlign: 'center', width: '74px' }}>Penalty Days</th>
                                        <th style={{ textAlign: 'center', width: '74px' }}>Expense</th>
                                        <th style={{ textAlign: 'center', width: '74px' }}>Sal Advn</th>
                                        <th style={{ textAlign: 'right' }}>Final Net</th>
                                        <th style={{ textAlign: 'center' }}>Actions</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {previews
                                        .map((p, idx) => ({ p, idx }))
                                        .filter(({ p }) => {
                                            if (!empSearch.trim()) return true;
                                            const q = empSearch.toLowerCase().trim();
                                            return (p.empName || '').toLowerCase().includes(q) || (p.empCode || '').toLowerCase().includes(q);
                                        })
                                        .map(({ p, idx }) => (
                                        <tr key={idx}>
                                            <td style={{ textAlign: 'center' }}>
                                                <input type="checkbox" checked={!!p.sendEmail} onChange={(e) => handleEmailToggle(idx, e.target.checked)} style={{ cursor: 'pointer', transform: 'scale(1.2)' }}/>
                                            </td>
                                            <td>
                                                <div style={{ fontSize: '0.8rem', fontWeight: '600', lineHeight: '1.2' }}>{p.empName}</div>
                                                <div style={{ fontSize: '0.68rem', opacity: 0.7 }}>{p.empCode}</div>
                                            </td>
                                            <td style={{ textAlign: 'center', fontSize: '0.9rem', whiteSpace: 'nowrap' }}>
                                                <div style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                                                    <input type="text" inputMode="decimal"    value={p.present} onChange={(e) => handleAttendanceChange(idx, 'present', e.target.value)} onKeyDown={(e) => { if (e.key === 'ArrowUp' || e.key === 'ArrowDown') e.preventDefault(); }} onFocus={(e) => e.currentTarget.select()} onBlur={() => handleFieldBlur(idx, 'present')} title="Present Days (P)" disabled={isFinalized} className="form-input-sm" style={{ width: '36px', textAlign: 'center', padding: '2px', fontSize: '0.85rem', fontWeight: 'bold' }} />
                                                    <span style={{ opacity: 0.6 }}>/</span>
                                                    <input type="text" inputMode="decimal"    value={p.absent} onChange={(e) => handleAttendanceChange(idx, 'absent', e.target.value)} onKeyDown={(e) => { if (e.key === 'ArrowUp' || e.key === 'ArrowDown') e.preventDefault(); }} onFocus={(e) => e.currentTarget.select()} onBlur={() => handleFieldBlur(idx, 'absent')} title="Absent Days (A)" disabled={isFinalized} className="form-input-sm" style={{ width: '36px', textAlign: 'center', padding: '2px', fontSize: '0.85rem' }} />
                                                    <span style={{ opacity: 0.6 }}>/</span>
                                                    <input type="text" inputMode="decimal"    value={p.leave} onChange={(e) => handleAttendanceChange(idx, 'leave', e.target.value)} onKeyDown={(e) => { if (e.key === 'ArrowUp' || e.key === 'ArrowDown') e.preventDefault(); }} onFocus={(e) => e.currentTarget.select()} onBlur={() => handleFieldBlur(idx, 'leave')} title="Leave Days (L)" disabled={isFinalized} className="form-input-sm" style={{ width: '36px', textAlign: 'center', padding: '2px', fontSize: '0.85rem' }} />
                                                    <span style={{ opacity: 0.6 }}>/</span>
                                                    <input type="text" inputMode="decimal"    value={p.holiday} onChange={(e) => handleAttendanceChange(idx, 'holiday', e.target.value)} onKeyDown={(e) => { if (e.key === 'ArrowUp' || e.key === 'ArrowDown') e.preventDefault(); }} onFocus={(e) => e.currentTarget.select()} onBlur={() => handleFieldBlur(idx, 'holiday')} title="Holiday Days (H)" disabled={isFinalized} className="form-input-sm" style={{ width: '36px', textAlign: 'center', padding: '2px', fontSize: '0.85rem' }} />
                                                </div>
                                            </td>
                                            <td style={{ textAlign: 'center' }}>
                                                <input type="text" inputMode="decimal"  value={p.ptDed} onChange={(e) => handlePTChange(idx, e.target.value)} onKeyDown={(e) => { if (e.key === 'ArrowUp' || e.key === 'ArrowDown') e.preventDefault(); }} onFocus={(e) => e.currentTarget.select()} onBlur={() => handleFieldBlur(idx, 'ptDed')} disabled={isFinalized} className="form-input-sm" style={{ width: '52px', textAlign: 'center', padding: '2px', fontSize: '0.85rem' }}/>
                                            </td>
                                            <td style={{ textAlign: 'center' }}>
                                                <input type="text" inputMode="decimal"  value={p.pfDed} onChange={(e) => handlePFChange(idx, e.target.value)} onKeyDown={(e) => { if (e.key === 'ArrowUp' || e.key === 'ArrowDown') e.preventDefault(); }} onFocus={(e) => e.currentTarget.select()} onBlur={() => handleFieldBlur(idx, 'pfDed')} disabled={isFinalized} className="form-input-sm" style={{ width: '52px', textAlign: 'center', padding: '2px', fontSize: '0.85rem' }}/>
                                            </td>
                                            <td style={{ textAlign: 'center' }}>
                                                <input type="text" inputMode="decimal"   value={p.penaltyDays} onChange={(e) => handlePenaltyChange(idx, e.target.value)} onKeyDown={(e) => { if (e.key === 'ArrowUp' || e.key === 'ArrowDown') e.preventDefault(); }} onFocus={(e) => e.currentTarget.select()} onBlur={() => handleFieldBlur(idx, 'penaltyDays')} disabled={isFinalized} className="form-input-sm" style={{ width: '52px', textAlign: 'center', padding: '2px', fontSize: '0.85rem' }}/>
                                            </td>
                                            <td style={{ textAlign: 'center' }}>
                                                <input type="text" inputMode="decimal"  value={p.expense} onChange={(e) => handleExpenseChange(idx, e.target.value)} onKeyDown={(e) => { if (e.key === 'ArrowUp' || e.key === 'ArrowDown') e.preventDefault(); }} onFocus={(e) => e.currentTarget.select()} onBlur={() => handleFieldBlur(idx, 'expense')} disabled={isFinalized} className="form-input-sm" style={{ width: '52px', textAlign: 'center', padding: '2px', fontSize: '0.85rem' }}/>
                                            </td>
                                            <td style={{ textAlign: 'center' }}>
                                                <input type="text" inputMode="decimal"  value={p.advDed} onChange={(e) => handleSalAdvnChange(idx, e.target.value)} onKeyDown={(e) => { if (e.key === 'ArrowUp' || e.key === 'ArrowDown') e.preventDefault(); }} onFocus={(e) => e.currentTarget.select()} onBlur={() => handleFieldBlur(idx, 'advDed')} title="Salary Advance Deduction" disabled={isFinalized} className="form-input-sm" style={{ width: '52px', textAlign: 'center', padding: '2px', fontSize: '0.85rem' }}/>
                                            </td>
                                            <td style={{ textAlign: 'right' }}>
                                                <input
                                                    type="text"
                                                    inputMode="decimal"
                                                    value={p.finalSalary}
                                                    onChange={(e) => handleFinalSalaryChange(idx, e.target.value)}
                                                    onKeyDown={(e) => { if (e.key === 'ArrowUp' || e.key === 'ArrowDown') e.preventDefault(); }}
                                                    onFocus={(e) => e.currentTarget.select()}
                                                    onBlur={() => handleFieldBlur(idx, 'finalSalary')}
                                                    disabled={isFinalized} className="form-input-sm"
                                                    style={{ width: '72px', textAlign: 'right', padding: '2px 6px', fontSize: '0.88rem', fontWeight: 'bold' }}
                                                    title="Manually adjust Final Net Salary"
                                                />
                                            </td>
                                            <td style={{ textAlign: 'center' }}>
                                                <div style={{ display: 'flex', justifyContent: 'center', gap: '8px' }}>
                                                    <button onClick={() => setPreviewData(p)} style={{ background: 'none', border: 'none', color: '#007bff', cursor: 'pointer' }} title="Preview HTML">
                                                        <Eye size={18} />
                                                    </button>
                                                    <button onClick={() => downloadPdf(p)} disabled={generatingPdf === p.empCode} style={{ background: 'none', border: 'none', color: '#28a745', cursor: 'pointer', opacity: generatingPdf === p.empCode ? 0.5 : 1 }} title="Download PDF">
                                                        <Download size={18} />
                                                    </button>
                                                    <button
                                                        onClick={() => saveRow(idx)}
                                                        disabled={isFinalized || savingRowKey === (p.empCode || p.email || String(idx))}
                                                        style={{
                                                            background: p.isDirty ? 'rgba(245, 158, 11, 0.16)' : p.rowSaved ? 'rgba(16, 185, 129, 0.14)' : 'rgba(148, 163, 184, 0.1)',
                                                            border: `1px solid ${p.isDirty ? 'rgba(245, 158, 11, 0.55)' : p.rowSaved ? 'rgba(16, 185, 129, 0.45)' : 'rgba(148, 163, 184, 0.25)'}`,
                                                            color: p.isDirty ? '#fbbf24' : p.rowSaved ? '#10b981' : '#94a3b8',
                                                            cursor: 'pointer',
                                                            borderRadius: '5px',
                                                            padding: '3px 7px',
                                                            display: 'inline-flex',
                                                            alignItems: 'center',
                                                            gap: '3px',
                                                            fontSize: '0.7rem',
                                                            fontWeight: 600,
                                                            opacity: savingRowKey === (p.empCode || p.email || String(idx)) ? 0.5 : 1
                                                        }}
                                                        title={p.isDirty ? 'Save changes for this employee' : p.rowSaved ? 'Saved' : 'Save row'}
                                                    >
                                                        <Save size={13} />
                                                        <span>{savingRowKey === (p.empCode || p.email || String(idx)) ? '...' : p.rowSaved && !p.isDirty ? 'Saved' : 'Save'}</span>
                                                    </button>
                                                </div>
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>

                        <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem', marginTop: '1rem' }}>
                            {showMailConfig && (
                                <div style={{ width: '100%', padding: '12px', border: '1px solid #334155', borderRadius: '8px', background: 'rgba(15,23,42,0.4)' }}>
                                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '10px' }}>
                                        <h3 style={{ fontSize: '0.9rem', margin: 0, fontWeight: '600' }}>Mail Configurations</h3>
                                        <button onClick={saveMailConfig} className="btn btn-sm btn-outline-primary" style={{ padding: '2px 8px', fontSize: '0.75rem' }}>Save Config</button>
                                    </div>
                                    <div style={{ marginBottom: '10px' }}>
                                        <label style={{ display: 'block', fontSize: '0.8rem', marginBottom: '4px', opacity: 0.8 }}>Message Body</label>
                                        <textarea value={emailMessage} onChange={(e) => setEmailMessage(e.target.value)} rows={2} className="form-input" style={{ width: '100%', padding: '8px', background: 'transparent', border: '1px solid #334155', borderRadius: '4px', color: 'inherit' }}/>
                                    </div>
                                    <div style={{ display: 'flex', gap: '1rem' }}>
                                        <div style={{ flex: 1 }}>
                                            <input type="text" value={preparedBy} onChange={(e) => setPreparedBy(e.target.value)} placeholder="Prepared By - Name" disabled={isFinalized} className="form-input-sm" style={{ width: '100%', padding: '8px', background: 'rgba(255,255,255,0.02)', border: '1px solid #334155', borderRadius: '4px', color: 'inherit', fontSize: '0.85rem' }}/>
                                        </div>
                                        <div style={{ flex: 1 }}>
                                            <input type="text" value={sanctionedBy} onChange={(e) => setSanctionedBy(e.target.value)} placeholder="Sanctioned By - Name" disabled={isFinalized} className="form-input-sm" style={{ width: '100%', padding: '8px', background: 'rgba(255,255,255,0.02)', border: '1px solid #334155', borderRadius: '4px', color: 'inherit', fontSize: '0.85rem' }}/>
                                        </div>
                                    </div>
                                </div>
                            )}
                            <div style={{ display: 'flex', gap: '12px', flexWrap: 'wrap', alignItems: 'center', width: '100%' }}>
                                <button type="button" onClick={() => setShowMailConfig(!showMailConfig)} className="btn btn-outline" style={{ padding: '8px 14px', fontSize: '0.85rem', border: '1px solid #334155', borderRadius: '6px', color: '#cbd5e1', background: 'transparent', cursor: 'pointer' }}>
                                    {showMailConfig ? 'Hide Mail Config' : 'Mail Config'}
                                </button>
                                <button onClick={finalizePayrun} disabled={finalizing || isFinalized || previews.length === 0} className="btn btn-success" style={{ padding: '10px 20px', fontSize: '0.95rem', fontWeight: 'bold', backgroundColor: isFinalized ? '#065f46' : '#10b981', color: '#fff', border: 'none', borderRadius: '6px', opacity: isFinalized ? 0.75 : 1, cursor: isFinalized ? 'not-allowed' : 'pointer' }}>
                                    <Save size={16} style={{ marginRight: '8px', verticalAlign: 'middle' }} />
                                    {finalizing ? 'Saving...' : isFinalized ? 'Finalized & Locked' : 'Finalize & Save Payrun'}
                                </button>
                                <button onClick={sendEmails} disabled={sendingEmails} className="btn btn-primary" style={{ padding: '10px 20px', fontSize: '0.95rem', fontWeight: 'bold', backgroundColor: '#3b82f6', color: '#fff', border: 'none', borderRadius: '6px', cursor: 'pointer' }}>
                                    <Mail size={16} style={{ marginRight: '8px', verticalAlign: 'middle' }} />
                                    {sendingEmails ? `Sending (${mailProgress ? mailProgress.sent : 0}/${mailProgress ? mailProgress.total : 0})...` : `Process All Selected (${previews.filter(p => p.sendEmail).length})`}
                                </button>
                                {mailProgress && (
                                    <div style={{
                                        display: 'inline-flex',
                                        alignItems: 'center',
                                        gap: '8px',
                                        padding: '7px 12px',
                                        borderRadius: '6px',
                                        background: 'rgba(15, 23, 42, 0.85)',
                                        border: `1px solid ${sendingEmails ? 'rgba(56, 189, 248, 0.45)' : 'rgba(16, 185, 129, 0.45)'}`,
                                        fontSize: '0.82rem',
                                        color: '#e2e8f0',
                                        fontWeight: 600
                                    }}>
                                        <span style={{ color: '#10b981' }}>Mailed: {mailProgress.sent} / {mailProgress.total}</span>
                                        {sendingEmails && (
                                            <span style={{ color: '#fbbf24' }}>• Waiting: {Math.max(0, mailProgress.total - mailProgress.sent - mailProgress.failed)}</span>
                                        )}
                                        {mailProgress.failed > 0 && (
                                            <span style={{ color: '#f87171' }}>• Failed: {mailProgress.failed}</span>
                                        )}
                                    </div>
                                )}
                                <button onClick={wipePayrun} disabled={wiping || finalizing || previews.length === 0} className="btn btn-danger" style={{ marginLeft: 'auto', padding: '10px 20px', fontSize: '0.95rem', fontWeight: 'bold', backgroundColor: '#ef4444', color: '#fff', border: 'none', borderRadius: '6px', cursor: 'pointer' }} title="Reset all calculations for this month (requires double confirmation)">
                                    <Trash2 size={16} style={{ marginRight: '8px', verticalAlign: 'middle' }} />
                                    {wiping ? 'Resetting...' : 'Reset Month'}
                                </button>
                            </div>
                        </div>
                    </>
                )}
            </div>

            {/* Hidden Templates purely for html2canvas to fetch */}
            <div style={{ display: 'none' }}>
                {previews.map((p, idx) => (
                    <div key={idx} id={`salary-slip-${p.empCode}`} style={{ position: 'absolute', left: '-9999px', top: '-9999px' }}>
                        <SalarySlipTemplate data={p} preparedBy={preparedBy} sanctionedBy={sanctionedBy} month={payrunMonth} year={payrunYear} logoId={logoId} signatureId={signatureId} />
                    </div>
                ))}
            </div>

            {/* EPF w.e.f. Policy Modal */}
            {showEpfModal && (
                <div style={{ position: 'fixed', inset: 0, zIndex: 9999, background: 'rgba(0,0,0,0.75)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '1rem' }}>
                    <div style={{ background: '#0f172a', border: '1px solid #334155', borderRadius: '10px', width: '440px', maxWidth: '100%', padding: '1.25rem', color: '#e2e8f0', boxShadow: '0 20px 50px rgba(0,0,0,0.6)' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem', paddingBottom: '0.65rem', borderBottom: '1px solid #334155' }}>
                            <h3 style={{ margin: 0, fontSize: '1rem', fontWeight: 'bold', color: '#38bdf8', display: 'flex', alignItems: 'center', gap: '8px' }}>
                                <Sliders size={16} /> EPF Policy & Effective Date (w.e.f.)
                            </h3>
                            <button onClick={() => setShowEpfModal(false)} style={{ background: 'none', border: 'none', color: '#94a3b8', cursor: 'pointer' }}>
                                <X size={18} />
                            </button>
                        </div>
                        <p style={{ fontSize: '0.78rem', color: '#94a3b8', marginTop: 0, marginBottom: '1rem', lineHeight: 1.4 }}>
                            Payroll months on or after the selected <strong>w.e.f.</strong> month will use the New Max PF Cap. Earlier months automatically retain the Prior Max PF Cap.
                        </p>
                        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px', marginBottom: '12px' }}>
                            <div>
                                <label style={{ display: 'block', fontSize: '0.75rem', color: '#cbd5e1', marginBottom: '4px' }}>Effective From Month</label>
                                <select value={draftEpfMonth} onChange={e => setDraftEpfMonth(e.target.value)} className="form-control" style={{ width: '100%', padding: '7px', fontSize: '0.85rem', background: '#1e293b', color: '#fff', border: '1px solid #334155', borderRadius: '6px' }}>
                                    {['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'].map(m => (
                                        <option key={m} value={m}>{m}</option>
                                    ))}
                                </select>
                            </div>
                            <div>
                                <label style={{ display: 'block', fontSize: '0.75rem', color: '#cbd5e1', marginBottom: '4px' }}>Effective From Year</label>
                                <select value={draftEpfYear} onChange={e => setDraftEpfYear(e.target.value)} className="form-control" style={{ width: '100%', padding: '7px', fontSize: '0.85rem', background: '#1e293b', color: '#fff', border: '1px solid #334155', borderRadius: '6px' }}>
                                    {[2024, 2025, 2026, 2027, 2028].map(y => (
                                        <option key={y} value={String(y)}>{y}</option>
                                    ))}
                                </select>
                            </div>
                        </div>
                        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px', marginBottom: '1.25rem' }}>
                            <div>
                                <label style={{ display: 'block', fontSize: '0.75rem', color: '#cbd5e1', marginBottom: '4px' }}>New Max PF Cap (₹)</label>
                                <input type="number" min="0" value={draftNewCap} onChange={e => setDraftNewCap(e.target.value)} style={{ width: '100%', padding: '7px', fontSize: '0.85rem', background: '#1e293b', color: '#fff', border: '1px solid #334155', borderRadius: '6px', boxSizing: 'border-box' }} />
                                <span style={{ fontSize: '0.68rem', color: '#64748b' }}>12% of ₹25,000 = ₹3,000</span>
                            </div>
                            <div>
                                <label style={{ display: 'block', fontSize: '0.75rem', color: '#cbd5e1', marginBottom: '4px' }}>Prior Max PF Cap (₹)</label>
                                <input type="number" min="0" value={draftOldCap} onChange={e => setDraftOldCap(e.target.value)} style={{ width: '100%', padding: '7px', fontSize: '0.85rem', background: '#1e293b', color: '#fff', border: '1px solid #334155', borderRadius: '6px', boxSizing: 'border-box' }} />
                                <span style={{ fontSize: '0.68rem', color: '#64748b' }}>12% of ₹15,000 = ₹1,800</span>
                            </div>
                        </div>
                        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px' }}>
                            <button onClick={() => setShowEpfModal(false)} style={{ padding: '7px 14px', fontSize: '0.82rem', background: 'transparent', color: '#94a3b8', border: '1px solid #334155', borderRadius: '6px', cursor: 'pointer' }}>
                                Cancel
                            </button>
                            <button onClick={saveEpfPolicy} disabled={savingEpfPolicy} style={{ padding: '7px 16px', fontSize: '0.82rem', fontWeight: 'bold', background: '#0ea5e9', color: '#fff', border: 'none', borderRadius: '6px', cursor: 'pointer', opacity: savingEpfPolicy ? 0.6 : 1 }}>
                                {savingEpfPolicy ? 'Saving...' : 'Save & Apply Policy'}
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* HTML Preview Modal */}
            {previewData && (
                <div style={{ position: 'fixed', inset: 0, zIndex: 9999, background: 'rgba(0,0,0,0.8)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '2rem' }}>
                    <div style={{ background: '#fff', borderRadius: '8px', overflow: 'hidden', display: 'flex', flexDirection: 'column', width: '220mm', height: '95vh', maxWidth: '100%' }}>
                        <div style={{ padding: '1rem 1.5rem', borderBottom: '1px solid #ddd', display: 'flex', justifyContent: 'space-between', alignItems: 'center', background: '#f8f9fa' }}>
                            <h3 style={{ margin: 0, color: '#333' }}>HTML Live Preview</h3>
                            <button onClick={() => setPreviewData(null)} style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#888' }}>
                                <X size={24} />
                            </button>
                        </div>
                        <div style={{ flex: 1, overflow: 'auto', background: '#e9ecef', padding: '2rem', display: 'flex', justifyContent: 'center' }}>
                            <div style={{ transform: 'scale(0.85)', transformOrigin: 'top center', marginBottom: '-50px' }}>
                                <SalarySlipTemplate data={previewData} preparedBy={preparedBy} sanctionedBy={sanctionedBy} month={payrunMonth} year={payrunYear} logoId={logoId} signatureId={signatureId} />
                            </div>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

export default PayrunSystem;


