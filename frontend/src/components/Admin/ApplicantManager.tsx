import React, { useState, useEffect } from 'react';
import api from '../../api/client';
import PDFGenerator from './PDFGenerator';
import ExistingStaffModal from './ExistingStaffModal';
import ApplicantVerificationModal from './ApplicantVerificationModal';

const ApplicantManager: React.FC = () => {
  const adminRole = sessionStorage.getItem('admin_role') || 'superadmin';
  const [applicants, setApplicants] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [pdfTask, setPdfTask] = useState<{app: any, type: 'offer' | 'appointment'} | null>(null);
  const [showStaffModal, setShowStaffModal] = useState(false);
  const [verificationApp, setVerificationApp] = useState<any | null>(null);
  const [filterMonth, setFilterMonth] = useState<string>(new Date().getMonth().toString());
  const [filterYear, setFilterYear] = useState<string>(new Date().getFullYear().toString());
  const [searchTerm, setSearchTerm] = useState<string>('');
  const [showMonthPicker, setShowMonthPicker] = useState(false);

  const fetchApplicants = async () => {
    try {
      setLoading(true);
      const res = await api.get(`/admin/applicants?month=${filterMonth}&year=${filterYear}`);
      if (res.data.success) {
        setApplicants(res.data.applicants);
        setVerificationApp((prev: any) => {
          if (!prev) return prev;
          const updated = res.data.applicants.find((a: any) => a.email === prev.email);
          return updated || prev;
        });
      }
      } catch (err) {
        console.error("Failed to load applicants", err);
      } finally {
        setLoading(false);
      }
    };
  
    const handleToggleLogin = async (email: string, currentStatus: boolean) => {
      try {
        const res = await api.post('/admin/toggle-access', { email, canLogin: !currentStatus });
        if (res.data.success) {
          setApplicants(prev => prev.map(a => a.email === email ? { ...a, canLogin: !currentStatus } : a));
        } else {
          alert("Failed to toggle login access");
        }
      } catch (e) {
        console.error(e);
        alert("Error toggling access");
      }
    };
  
    useEffect(() => {
    fetchApplicants();
  }, [filterMonth, filterYear]);

  const filteredApplicants = applicants.filter(app => {
    if (!searchTerm.trim()) return true;
    const q = searchTerm.toLowerCase().trim();
    return (
      (app.fullName && app.fullName.toLowerCase().includes(q)) ||
      (app.email && app.email.toLowerCase().includes(q)) ||
      (app.phone && app.phone.toLowerCase().includes(q)) ||
      (app.empCode && app.empCode.toLowerCase().includes(q)) ||
      (app.designation && app.designation.toLowerCase().includes(q)) ||
      (app.division && app.division.toLowerCase().includes(q)) ||
      (app.formData?.fullName && app.formData.fullName.toLowerCase().includes(q)) ||
      (app.formData?.email && app.formData.email.toLowerCase().includes(q))
    );
  });

  const handleDelete = async (email: string) => {
    if (!window.confirm(`Are you sure you want to permanently delete applicant ${email}?`)) return;
    try {
      const res = await api.delete(`/admin/applicant/${email}`);
      if (res.data.success) {
        setApplicants(applicants.filter(app => app.email !== email));
        alert('Applicant deleted successfully');
      } else {
        alert(res.data.error || 'Failed to delete applicant');
      }
    } catch (err) {
      console.error('Delete failed:', err);
      alert('Error deleting applicant');
    }
  };

  if (pdfTask) {
    return (
      <PDFGenerator 
        applicant={pdfTask.app} 
        type={pdfTask.type} 
        onCancel={() => setPdfTask(null)}
        onComplete={() => setPdfTask(null)}
      />
    );
  }

  return (
    <div style={{ width: '100%' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem', flexWrap: 'wrap', gap: '1rem' }}>
        <h2>
          Applicant Management{' '}
          <span style={{ fontSize: '0.9rem', fontWeight: 600, color: '#34d399' }}>
            ({filteredApplicants.filter(a => a.canLogin !== false).length} Active)
          </span>
        </h2>
        <div style={{ display: 'flex', gap: '10px', alignItems: 'center' }}>
          <div style={{ position: 'relative' }}>
            <div 
              className="form-input-sm" 
              style={{ width: '120px', cursor: 'pointer', display: 'flex', justifyContent: 'space-between', alignItems: 'center', userSelect: 'none' }}
              onClick={() => setShowMonthPicker(!showMonthPicker)}
            >
              <span>{filterMonth === 'all' ? 'All Months' : new Date(2000, parseInt(filterMonth), 1).toLocaleString('default', { month: 'short' })}</span>
              <span style={{ fontSize: '0.7rem' }}>▼</span>
            </div>
            {showMonthPicker && (
              <div style={{
                position: 'absolute', top: '100%', left: 0, marginTop: '4px', padding: '10px',
                background: '#1e293b', border: '1px solid var(--glass-border)', borderRadius: '8px',
                boxShadow: '0 10px 25px rgba(0,0,0,0.5)', zIndex: 100, width: '220px'
              }}>
                <div style={{ marginBottom: '8px', textAlign: 'center' }}>
                   <button 
                     onClick={() => { setFilterMonth('all'); setFilterYear('all'); setShowMonthPicker(false); }}
                     style={{ 
                       width: '100%', padding: '6px', background: filterMonth === 'all' ? 'var(--primary)' : 'transparent', 
                       border: filterMonth === 'all' ? 'none' : '1px solid rgba(255,255,255,0.1)', color: '#fff', borderRadius: '4px', cursor: 'pointer',
                       fontSize: '0.85rem'
                     }}
                   >All Months</button>
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '6px' }}>
                  {Array.from({length: 12}).map((_, i) => {
                    const isSel = filterMonth === i.toString();
                    return (
                      <div 
                        key={i}
                        onClick={() => { setFilterMonth(i.toString()); setShowMonthPicker(false); }}
                        style={{
                          textAlign: 'center', padding: '6px', borderRadius: '4px', cursor: 'pointer',
                          background: isSel ? 'var(--primary)' : 'rgba(255, 255, 255, 0.05)',
                          color: isSel ? '#fff' : '#cbd5e1',
                          fontSize: '0.85rem', transition: 'all 0.2s'
                        }}
                      >
                        {new Date(2000, i, 1).toLocaleString('default', { month: 'short' })}
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
          <select className="form-input-sm" value={filterYear} onChange={e => setFilterYear(e.target.value)} style={{ width: 'auto' }}>
            <option value="all">All Years</option>
            {[2023, 2024, 2025, 2026, 2027].map(y => (
              <option key={y} value={y}>{y}</option>
            ))}
          </select>
          <input 
            type="text" 
            placeholder="Search by name, email, phone..." 
            className="form-input-sm" 
            style={{ width: '220px' }} 
            value={searchTerm} 
            onChange={e => setSearchTerm(e.target.value)} 
          />
          {adminRole !== 'subadmin' && (
            <button className="btn btn-sm btn-primary" onClick={() => setShowStaffModal(true)}>Add Existing Staff</button>
          )}
        </div>
      </div>

      {loading ? (
        <div style={{ textAlign: 'center', padding: '2rem' }}>Loading applicants...</div>
      ) : (
        <div style={{ overflowX: 'auto' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', border: '1px solid rgba(255, 255, 255, 0.15)', fontSize: '0.9rem' }}>
            <thead>
              <tr style={{ borderBottom: '1px solid rgba(255, 255, 255, 0.15)', backgroundColor: 'rgba(255, 255, 255, 0.05)', color: '#cbd5e1' }}>
                <th style={{ padding: '8px 12px', borderRight: '1px solid rgba(255, 255, 255, 0.15)' }}>Name</th>
                <th style={{ padding: '8px 12px', borderRight: '1px solid rgba(255, 255, 255, 0.15)' }}>Status</th>
                <th style={{ padding: '8px 12px', borderRight: '1px solid rgba(255, 255, 255, 0.15)' }}>Access ({filteredApplicants.filter(a => a.canLogin !== false).length})</th>
                <th style={{ padding: '8px 12px', borderRight: '1px solid rgba(255, 255, 255, 0.15)' }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {filteredApplicants.map((app, idx) => (
                <tr key={idx} style={{ borderBottom: '1px solid rgba(255, 255, 255, 0.15)', backgroundColor: idx % 2 === 0 ? 'transparent' : 'rgba(255, 255, 255, 0.02)' }}>
                  <td style={{ padding: '8px 12px', borderRight: '1px solid rgba(255, 255, 255, 0.15)', verticalAlign: 'middle' }}>
                    <div>{app.fullName}</div>
                    <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>{app.email}</div>
                  </td>
                  <td style={{ padding: '8px 12px', borderRight: '1px solid rgba(255, 255, 255, 0.15)', verticalAlign: 'middle' }}>
                    <span className={`badge ${app.status || 'pending'}`}>{app.status || 'Draft'}</span>
                  </td>
                  <td style={{ padding: '8px 12px', borderRight: '1px solid rgba(255, 255, 255, 0.15)', verticalAlign: 'middle' }}>
                    <label style={{ position: 'relative', display: 'inline-block', width: '40px', height: '22px' }}>
                      <input type="checkbox" disabled={adminRole === 'subadmin'} checked={app.canLogin !== false} onChange={() => handleToggleLogin(app.email, app.canLogin !== false)} style={{ opacity: 0, width: 0, height: 0 }} />
                      <span style={{
                        position: 'absolute', cursor: 'pointer', top: 0, left: 0, right: 0, bottom: 0,
                        backgroundColor: app.canLogin !== false ? 'var(--accent)' : '#ccc',
                        transition: '.4s', borderRadius: '34px'
                      }}>
                        <span style={{
                          position: 'absolute', content: '""', height: '14px', width: '14px',
                          left: '4px', bottom: '4px', backgroundColor: 'white', transition: '.4s', borderRadius: '50%',
                          transform: app.canLogin !== false ? 'translateX(18px)' : 'translateX(0)'
                        }} />
                      </span>
                    </label>
                  </td>
                  <td style={{ padding: '8px 12px', borderRight: '1px solid rgba(255, 255, 255, 0.15)', verticalAlign: 'middle' }}>
                    <div style={{ display: 'flex', gap: '5px', width: '100%', alignItems: 'center' }}>
                      <button className="btn btn-sm btn-outline" onClick={() => setVerificationApp(app)}>Review / View</button>
                      {app.status === 'approved' && !app.offerLetterData && adminRole !== 'subadmin' && (
                        <button className="btn btn-sm btn-primary" onClick={() => setPdfTask({app, type: 'offer'})}>Offer Letter</button>
                      )}
                      {app.status === 'joined' && !app.apptLetterData && adminRole !== 'subadmin' && (
                        <button className="btn btn-sm btn-primary" style={{background: '#10b981', color: 'white'}} onClick={() => setPdfTask({app, type: 'appointment'})}>Appt Letter</button>
                      )}
                      {adminRole !== 'subadmin' && (
                        <button className="btn btn-sm btn-outline" title="Delete Applicant" style={{ borderColor: '#ef4444', color: '#ef4444', padding: '0.25rem 0.5rem', marginLeft: 'auto' }} onClick={() => handleDelete(app.email)}>🗑️</button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
              {filteredApplicants.length === 0 && (
                <tr>
                  <td colSpan={4} style={{ textAlign: 'center', padding: '2rem', color: 'var(--text-muted)' }}>
                    {applicants.length === 0 ? 'No applicants found.' : 'No applicants match your search.'}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}

      {showStaffModal && (
        <ExistingStaffModal 
          onClose={() => setShowStaffModal(false)} 
          onSuccess={() => { setShowStaffModal(false); fetchApplicants(); }} 
        />
      )}

      {verificationApp && (
        <ApplicantVerificationModal 
          applicant={verificationApp} 
          managersList={applicants.filter((a: any) => a.canLogin !== false && a.status !== 'rejected' && (a.status === 'joined' || a.status === 'approved' || a.isExistingStaff))}
          onClose={() => setVerificationApp(null)} 
          onSuccess={() => { setVerificationApp(null); fetchApplicants(); }} 
          onRefresh={() => fetchApplicants()}
        />
      )}
    </div>
  );
};

export default ApplicantManager;
