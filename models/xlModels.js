const { DataTypes } = require('sequelize');

const generateId = () => Math.random().toString(36).substring(2, 15) + Date.now().toString(36);

module.exports = function initXlModels(sequelize) {
    const XlSample = sequelize.define('xl_sample', {
    _id: { type: DataTypes.STRING, primaryKey: true, defaultValue: generateId },
    employeeId: { type: DataTypes.STRING, allowNull: false },
    month: { type: DataTypes.STRING },
    year: { type: DataTypes.STRING },
    details: { type: DataTypes.TEXT },
    status: { type: DataTypes.STRING, defaultValue: 'Pending' },
    adminRemarks: { type: DataTypes.STRING },
    createdAt: { type: DataTypes.DATE, defaultValue: DataTypes.NOW }
});

const XlGift = sequelize.define('xl_gift', {
    _id: { type: DataTypes.STRING, primaryKey: true, defaultValue: generateId },
    employeeId: { type: DataTypes.STRING, allowNull: false },
    month: { type: DataTypes.STRING },
    year: { type: DataTypes.STRING },
    details: { type: DataTypes.TEXT },
    status: { type: DataTypes.STRING, defaultValue: 'Pending' },
    adminRemarks: { type: DataTypes.STRING },
    createdAt: { type: DataTypes.DATE, defaultValue: DataTypes.NOW }
});

const XlPrimarySales = sequelize.define('xl_primary_sales', {
    _id: { type: DataTypes.STRING, primaryKey: true, defaultValue: generateId },
    employeeId: { type: DataTypes.STRING, allowNull: false },
    month: { type: DataTypes.STRING },
    year: { type: DataTypes.STRING },
    date: { type: DataTypes.STRING },
    invoiceDate: { type: DataTypes.STRING },
    invoiceNumber: { type: DataTypes.STRING },
    division: { type: DataTypes.STRING },
    headquarter: { type: DataTypes.STRING },
    stockist: { type: DataTypes.STRING },
    amount: { type: DataTypes.FLOAT },
    grossInvValue: { type: DataTypes.FLOAT },
    netInvValue: { type: DataTypes.FLOAT },
    salableRtnValue: { type: DataTypes.FLOAT },
    expiryRtnValue: { type: DataTypes.FLOAT },
    productsData: { type: DataTypes.TEXT },
    status: { type: DataTypes.STRING, defaultValue: 'Pending' },
    adminRemarks: { type: DataTypes.STRING },
    createdAt: { type: DataTypes.DATE, defaultValue: DataTypes.NOW }
});

const XlSecondarySales = sequelize.define('xl_secondary_sales', {
    _id: { type: DataTypes.STRING, primaryKey: true, defaultValue: generateId },
    employeeId: { type: DataTypes.STRING, allowNull: false },
    month: { type: DataTypes.STRING },
    year: { type: DataTypes.STRING },
    date: { type: DataTypes.STRING },
    invoiceDate: { type: DataTypes.STRING },
    invoiceNumber: { type: DataTypes.STRING },
    division: { type: DataTypes.STRING },
    headquarter: { type: DataTypes.STRING },
    stockist: { type: DataTypes.STRING },
    productsData: { type: DataTypes.TEXT },
    amount: { type: DataTypes.FLOAT },
    status: { type: DataTypes.STRING, defaultValue: 'Pending' },
    adminRemarks: { type: DataTypes.STRING },
    createdAt: { type: DataTypes.DATE, defaultValue: DataTypes.NOW }
});

const XlGeoFencing = sequelize.define('xl_geo_fencing', {
    _id: { type: DataTypes.STRING, primaryKey: true, defaultValue: generateId },
    employeeId: { type: DataTypes.STRING, allowNull: false },
    entityType: { type: DataTypes.STRING },
    entityId: { type: DataTypes.STRING },
    latitude: { type: DataTypes.FLOAT },
    longitude: { type: DataTypes.FLOAT },
    geoAddress: { type: DataTypes.STRING },
    status: { type: DataTypes.STRING, defaultValue: 'Pending' },
    adminRemarks: { type: DataTypes.STRING },
    createdAt: { type: DataTypes.DATE, defaultValue: DataTypes.NOW }
});
    const XlDoctorControl = sequelize.define('xl_doctor_control', {
        _id: { type: DataTypes.STRING, primaryKey: true, defaultValue: generateId },
        type: { type: DataTypes.STRING, allowNull: false }, // Degree, Specialization, Hospital, Category
        name: { type: DataTypes.STRING, allowNull: false },
        isActive: { type: DataTypes.BOOLEAN, defaultValue: true },
          hq: { type: DataTypes.STRING },
          area: { type: DataTypes.STRING },
        // excelRowIndex: { type: DataTypes.INTEGER, defaultValue: 999999 },
        createdAt: { type: DataTypes.DATE, defaultValue: DataTypes.NOW }
    });

    const XlDoctor = sequelize.define('xl_doctor', {
        _id: { type: DataTypes.STRING, primaryKey: true, defaultValue: generateId },
        name: { type: DataTypes.STRING, allowNull: false },
        degree: { type: DataTypes.STRING },
        specialization: { type: DataTypes.STRING },
        hospital: { type: DataTypes.STRING },
        birthday: { type: DataTypes.STRING },
        anniversary: { type: DataTypes.STRING },
        mobile: { type: DataTypes.STRING },
        clinicContact: { type: DataTypes.STRING },
        contact: { type: DataTypes.STRING },
        email: { type: DataTypes.STRING },
        category: { type: DataTypes.STRING },
        visitDays: { type: DataTypes.STRING },
        uid: { type: DataTypes.STRING },
        address: { type: DataTypes.TEXT },
        headquarter: { type: DataTypes.STRING, set(val) { if(val) this.setDataValue('headquarter', val.toUpperCase().trim()); } },
        workingArea: { type: DataTypes.STRING },
        extraInformation: { type: DataTypes.TEXT },
        
        userAllotted: { type: DataTypes.STRING },
        updateAt: { type: DataTypes.STRING },
        
        employeeId: { type: DataTypes.STRING },
        
        adminRemarks: { type: DataTypes.STRING },
        
        status: { type: DataTypes.STRING, defaultValue: 'Pending' },
        employeeId: { type: DataTypes.STRING },
        employeeName: { type: DataTypes.STRING },
        editedBy: { type: DataTypes.STRING },
        adminRemarks: { type: DataTypes.STRING },
        approvedBy: { type: DataTypes.STRING },
        // excelRowIndex: { type: DataTypes.INTEGER, defaultValue: 999999 },
        
        lat1: { type: DataTypes.DOUBLE },
        lng1: { type: DataTypes.DOUBLE },
        geoAddress1: { type: DataTypes.STRING },
        lat2: { type: DataTypes.DOUBLE },
        lng2: { type: DataTypes.DOUBLE },
        geoAddress2: { type: DataTypes.STRING },
        createdAt: { type: DataTypes.DATE, defaultValue: DataTypes.NOW }
    });

    const XlChemist = sequelize.define('xl_chemist', {
        _id: { type: DataTypes.STRING, primaryKey: true, defaultValue: generateId },
        businessName: { type: DataTypes.STRING, allowNull: false },
        proprietorName: { type: DataTypes.STRING },
        uid: { type: DataTypes.STRING },
        certifications: { type: DataTypes.STRING },
        birthday: { type: DataTypes.STRING },
        mobile: { type: DataTypes.STRING },
        email: { type: DataTypes.STRING },
        address: { type: DataTypes.TEXT },
        city: { type: DataTypes.STRING },
        headquarter: { type: DataTypes.STRING, set(val) { if(val) this.setDataValue('headquarter', val.toUpperCase().trim()); } },
        workingArea: { type: DataTypes.STRING },
        extraInformation: { type: DataTypes.TEXT },
        userAllotted: { type: DataTypes.STRING },
        status: { type: DataTypes.STRING, defaultValue: 'Pending' },
        // excelRowIndex: { type: DataTypes.INTEGER, defaultValue: 999999 },
        
        lat1: { type: DataTypes.DOUBLE },
        lng1: { type: DataTypes.DOUBLE },
        geoAddress1: { type: DataTypes.STRING },
        lat2: { type: DataTypes.DOUBLE },
        lng2: { type: DataTypes.DOUBLE },
        geoAddress2: { type: DataTypes.STRING },
        createdAt: { type: DataTypes.DATE, defaultValue: DataTypes.NOW }
    });

    const XlStockist = sequelize.define('xl_stockist', {
        _id: { type: DataTypes.STRING, primaryKey: true, defaultValue: generateId },
        businessName: { type: DataTypes.STRING, allowNull: false },
        name: { type: DataTypes.STRING },
        uid: { type: DataTypes.STRING },
        certifications: { type: DataTypes.STRING },
        email: { type: DataTypes.STRING },
        gst: { type: DataTypes.STRING },
        drugLicense: { type: DataTypes.STRING },
        drugExpiryDate: { type: DataTypes.STRING },
        establishmentDate: { type: DataTypes.STRING },
        mobile: { type: DataTypes.STRING },
        address: { type: DataTypes.TEXT },
        city: { type: DataTypes.STRING },
        headquarter: { type: DataTypes.STRING, set(val) { if(val) this.setDataValue('headquarter', val.toUpperCase().trim()); } },
        workingArea: { type: DataTypes.STRING },
        extraInformation: { type: DataTypes.TEXT },
        userAllotted: { type: DataTypes.STRING },
        status: { type: DataTypes.STRING, defaultValue: 'Pending' },
        employeeId: { type: DataTypes.STRING },
        employeeName: { type: DataTypes.STRING },
        editedBy: { type: DataTypes.STRING },
        adminRemarks: { type: DataTypes.STRING },
        approvedBy: { type: DataTypes.STRING },
        // excelRowIndex: { type: DataTypes.INTEGER, defaultValue: 999999 },
        
        lat1: { type: DataTypes.DOUBLE },
        lng1: { type: DataTypes.DOUBLE },
        geoAddress1: { type: DataTypes.STRING },
        lat2: { type: DataTypes.DOUBLE },
        lng2: { type: DataTypes.DOUBLE },
        geoAddress2: { type: DataTypes.STRING },
        createdAt: { type: DataTypes.DATE, defaultValue: DataTypes.NOW }
    });

    const XlState = sequelize.define('xl_state', {
        _id: { type: DataTypes.STRING, primaryKey: true, defaultValue: generateId },
        uid: { type: DataTypes.STRING }, // e.g. STE1
        stateName: { type: DataTypes.STRING, allowNull: false },
        status: { type: DataTypes.STRING, defaultValue: 'Active' },
        
        controls: { type: DataTypes.JSON, defaultValue: {} },
        // excelRowIndex: { type: DataTypes.INTEGER, defaultValue: 999999 },
        createdAt: { type: DataTypes.DATE, defaultValue: DataTypes.NOW }
    });

    const XlHQ = sequelize.define('xl_hq', {
        _id: { type: DataTypes.STRING, primaryKey: true, defaultValue: generateId },
        uid: { type: DataTypes.STRING }, // e.g. HQS1
        state: { type: DataTypes.STRING, allowNull: false },
        hqName: { type: DataTypes.STRING, allowNull: false, set(val) { if(val) this.setDataValue('hqName', val.toUpperCase().trim()); } },
        parentHq: { type: DataTypes.STRING, set(val) { if(val) this.setDataValue('parentHq', val.toUpperCase().trim()); } },
        division: { type: DataTypes.STRING },
        status: { type: DataTypes.STRING, defaultValue: 'Active' },
        // excelRowIndex: { type: DataTypes.INTEGER, defaultValue: 999999 },
        createdAt: { type: DataTypes.DATE, defaultValue: DataTypes.NOW }
    });

    const XlCity = sequelize.define('xl_city', {
        _id: { type: DataTypes.STRING, primaryKey: true, defaultValue: generateId },
        uid: { type: DataTypes.STRING }, // e.g. CTY1
        state: { type: DataTypes.STRING, allowNull: false },
        hq: { type: DataTypes.STRING, allowNull: false, set(val) { if(val) this.setDataValue('hq', val.toUpperCase().trim()); } },
        cityName: { type: DataTypes.STRING, allowNull: false },
        areaType: { type: DataTypes.STRING, defaultValue: 'City' },
        employeeId: { type: DataTypes.STRING },
        employeeName: { type: DataTypes.STRING },
        editedBy: { type: DataTypes.STRING },
        approvedBy: { type: DataTypes.STRING },
        adminRemarks: { type: DataTypes.STRING },
        status: { type: DataTypes.STRING, defaultValue: 'Pending' },
        createdAt: { type: DataTypes.DATE, defaultValue: DataTypes.NOW }
    });

    const XlRoute = sequelize.define('xl_route', {
        _id: { type: DataTypes.STRING, primaryKey: true, defaultValue: generateId },
        uid: { type: DataTypes.STRING }, 
        state: { type: DataTypes.STRING, allowNull: false },
        hq: { type: DataTypes.STRING, allowNull: false, set(val) { if(val) this.setDataValue('hq', val.toUpperCase().trim()); } },
        fromCity: { type: DataTypes.STRING, allowNull: false },
        toCity: { type: DataTypes.STRING, allowNull: false },
        areaType: { type: DataTypes.STRING }, // Local, Ex-Station, Out-Station
        distance: { type: DataTypes.FLOAT },
        employeeId: { type: DataTypes.STRING },
        adminRemarks: { type: DataTypes.STRING },
        status: { type: DataTypes.STRING, defaultValue: 'Active' },
        // excelRowIndex: { type: DataTypes.INTEGER, defaultValue: 999999 },
        createdAt: { type: DataTypes.DATE, defaultValue: DataTypes.NOW }
    });

    const XlDivision = sequelize.define('xl_division', {
        _id: { type: DataTypes.STRING, primaryKey: true, defaultValue: generateId },
        uid: { type: DataTypes.STRING },
        divisionName: { type: DataTypes.STRING, allowNull: false },
        status: { type: DataTypes.STRING, defaultValue: 'Active' },
        // excelRowIndex: { type: DataTypes.INTEGER, defaultValue: 999999 },
        createdAt: { type: DataTypes.DATE, defaultValue: DataTypes.NOW }
    });

    const XlDesignation = sequelize.define('xl_designation', {
        targetDoctorCalls: { type: DataTypes.INTEGER, defaultValue: 0 },
        targetChemistCalls: { type: DataTypes.INTEGER, defaultValue: 0 },
        targetStockistCalls: { type: DataTypes.INTEGER, defaultValue: 0 },
        _id: { type: DataTypes.STRING, primaryKey: true, defaultValue: generateId },
        uid: { type: DataTypes.STRING },
        designationName: { type: DataTypes.STRING, allowNull: false },
        department: { type: DataTypes.STRING, defaultValue: 'SALES' },
        level: { type: DataTypes.INTEGER, allowNull: false },
        dailyAllowance: { type: DataTypes.FLOAT },
        exStationAllowance: { type: DataTypes.FLOAT },
        outStationAllowance: { type: DataTypes.FLOAT },
        status: { type: DataTypes.STRING, defaultValue: 'Active' },
        // excelRowIndex: { type: DataTypes.INTEGER, defaultValue: 999999 },
        createdAt: { type: DataTypes.DATE, defaultValue: DataTypes.NOW }
    });

    const XlNotification = sequelize.define('xl_notification', { _id: { type: DataTypes.STRING, primaryKey: true, defaultValue: generateId }, employeeId: { type: DataTypes.STRING, allowNull: false }, title: { type: DataTypes.STRING, allowNull: false }, message: { type: DataTypes.TEXT, allowNull: false }, isRead: { type: DataTypes.BOOLEAN, defaultValue: false }, createdAt: { type: DataTypes.DATE, defaultValue: DataTypes.NOW } });
    
    const XlAnnouncement = sequelize.define('xl_announcement', { 
            _id: { type: DataTypes.STRING, primaryKey: true, defaultValue: generateId }, 
            message: { type: DataTypes.TEXT, allowNull: false }, 
            active: { type: DataTypes.BOOLEAN, defaultValue: true },
            validFrom: { type: DataTypes.DATE },
            validUntil: { type: DataTypes.DATE }
        });
    const XlVacancyLog = sequelize.define('xl_vacancy_log', {
        _id: { type: DataTypes.STRING, primaryKey: true, defaultValue: generateId },
        headquarter: { type: DataTypes.STRING, allowNull: false },
        vacantFrom: { type: DataTypes.DATE, allowNull: false, defaultValue: DataTypes.NOW },
        vacantTo: { type: DataTypes.DATE },
        totalDays: { type: DataTypes.INTEGER },
        createdAt: { type: DataTypes.DATE, defaultValue: DataTypes.NOW }
    });

    const XlUser = sequelize.define('xl_user', {
        _id: { type: DataTypes.STRING, primaryKey: true, defaultValue: generateId },
        uid: { type: DataTypes.STRING },
        firstName: { type: DataTypes.STRING, allowNull: false },
        middleName: { type: DataTypes.STRING },
        lastName: { type: DataTypes.STRING },
        gender: { type: DataTypes.STRING },
        phone: { type: DataTypes.STRING },
        email: { type: DataTypes.STRING },
        password: { type: DataTypes.STRING },
        resetOtp: { type: DataTypes.STRING },
        resetOtpExpires: { type: DataTypes.DATE },
        dob: { type: DataTypes.STRING },
        hq: { type: DataTypes.STRING, set(val) { if(val) this.setDataValue('hq', val.toUpperCase().trim()); } },
        designation: { type: DataTypes.STRING },
        division: { type: DataTypes.STRING },
        employeeId: { type: DataTypes.STRING },
        doj: { type: DataTypes.STRING },
        reportingManager: { type: DataTypes.STRING },
        aadhar: { type: DataTypes.STRING },
        pan: { type: DataTypes.STRING },
        dailyAllowance: { type: DataTypes.FLOAT },
        exStationAllowance: { type: DataTypes.FLOAT },
        outStationAllowance: { type: DataTypes.FLOAT },
        streetAddress1: { type: DataTypes.STRING },
        streetAddress2: { type: DataTypes.STRING },
        city: { type: DataTypes.STRING },
        state: { type: DataTypes.STRING },
        status: { type: DataTypes.STRING, defaultValue: 'Active' },
        deactivateReason: { type: DataTypes.STRING },
        deactivateDate: { type: DataTypes.STRING },
        controls: { type: DataTypes.JSON, defaultValue: {} },
        // excelRowIndex: { type: DataTypes.INTEGER, defaultValue: 999999 },
        createdAt: { type: DataTypes.DATE, defaultValue: DataTypes.NOW }
    });

    const XlAdmin = sequelize.define('xl_admin', {
        _id: { type: DataTypes.STRING, primaryKey: true, defaultValue: generateId },
        uid: { type: DataTypes.STRING },
        firstName: { type: DataTypes.STRING, allowNull: false },
        middleName: { type: DataTypes.STRING },
        lastName: { type: DataTypes.STRING },
        gender: { type: DataTypes.STRING },
        phone: { type: DataTypes.STRING },
        email: { type: DataTypes.STRING },
        password: { type: DataTypes.STRING },
        resetOtp: { type: DataTypes.STRING },
        resetOtpExpires: { type: DataTypes.DATE },
        resetOtp: { type: DataTypes.STRING },
        resetOtpExpires: { type: DataTypes.DATE },
        dob: { type: DataTypes.STRING },
        hq: { type: DataTypes.STRING, set(val) { if(val) this.setDataValue('hq', val.toUpperCase().trim()); } },
        designation: { type: DataTypes.STRING },
        division: { type: DataTypes.STRING },
        employeeId: { type: DataTypes.STRING },
        doj: { type: DataTypes.STRING },
        reportingManager: { type: DataTypes.STRING },
        aadhar: { type: DataTypes.STRING },
        pan: { type: DataTypes.STRING },
        dailyAllowance: { type: DataTypes.FLOAT },
        exStationAllowance: { type: DataTypes.FLOAT },
        outStationAllowance: { type: DataTypes.FLOAT },
        streetAddress1: { type: DataTypes.STRING },
        streetAddress2: { type: DataTypes.STRING },
        city: { type: DataTypes.STRING },
        state: { type: DataTypes.STRING },
        status: { type: DataTypes.STRING, defaultValue: 'Active' },
        deactivateReason: { type: DataTypes.STRING },
        deactivateDate: { type: DataTypes.STRING },
        // excelRowIndex: { type: DataTypes.INTEGER, defaultValue: 999999 },
        createdAt: { type: DataTypes.DATE, defaultValue: DataTypes.NOW }
    });

    // Phase 2: Tour Program
    const XlTourProgram = sequelize.define('xl_tour_program', {
        _id: { type: DataTypes.STRING, primaryKey: true, defaultValue: generateId },
        employeeId: { type: DataTypes.STRING, allowNull: false },
        employeeName: { type: DataTypes.STRING },
        hq: { type: DataTypes.STRING, set(val) { if(val) this.setDataValue('hq', val.toUpperCase().trim()); } },
        month: { type: DataTypes.STRING, allowNull: false }, // e.g. "august"
        year: { type: DataTypes.STRING, allowNull: false },  // e.g. "2026"
        entries: { type: DataTypes.TEXT, defaultValue: '[]' }, // JSON array of {date, visitType, area}
        status: { type: DataTypes.STRING, defaultValue: 'Draft' }, // Draft / Submitted / Approved / Rejected
        adminRemarks: { type: DataTypes.TEXT },
        submittedAt: { type: DataTypes.DATE },
        approvedAt: { type: DataTypes.DATE },
        approvedBy: { type: DataTypes.STRING },
        // excelRowIndex: { type: DataTypes.INTEGER, defaultValue: 999999 },
        createdAt: { type: DataTypes.DATE, defaultValue: DataTypes.NOW }
    });

    // Phase 2: Daily Call Report (DCR)
    const XlDCR = sequelize.define('xl_dcr', {
        _id: { type: DataTypes.STRING, primaryKey: true, defaultValue: generateId },
        employeeId: { type: DataTypes.STRING, allowNull: false },
        employeeName: { type: DataTypes.STRING },
        headquarter: { type: DataTypes.STRING, set(val) { if(val) this.setDataValue('headquarter', val.toUpperCase().trim()); } },
        date: { type: DataTypes.STRING, allowNull: false },         // "YYYY-MM-DD"
        tourProgramId: { type: DataTypes.STRING },                  // FK to xl_tour_program
        entityType: { type: DataTypes.STRING },                     // "Doctor" or "Chemist"
        entityId: { type: DataTypes.STRING },                       // FK to xl_doctor or xl_chemist
        entityName: { type: DataTypes.STRING },
        discussion: { type: DataTypes.TEXT },
          status: { type: DataTypes.STRING, defaultValue: "Pending" },
          adminRemarks: { type: DataTypes.TEXT },
        samplesGiven: { type: DataTypes.TEXT, defaultValue: '[]' }, // JSON [{product, qty}]
        gifts: { type: DataTypes.TEXT, defaultValue: '[]' },        // JSON [{item, qty}]
        productsDetailed: { type: DataTypes.TEXT, defaultValue: '[]' },
        pobItems: { type: DataTypes.TEXT, defaultValue: '[]' },
        workedWith: { type: DataTypes.TEXT, defaultValue: '[]' },
        rating: { type: DataTypes.INTEGER, defaultValue: 0 },
        photoUrl: { type: DataTypes.STRING },
        workingAreaType: { type: DataTypes.STRING },
        workingAreas: { type: DataTypes.STRING },
        checkInTime: { type: DataTypes.STRING },
        checkOutTime: { type: DataTypes.STRING },
        latitude: { type: DataTypes.FLOAT },
        longitude: { type: DataTypes.FLOAT },
        geoAddress: { type: DataTypes.STRING },
        status: { type: DataTypes.STRING, defaultValue: 'Submitted' },
        approvedBy: { type: DataTypes.STRING },
        // excelRowIndex: { type: DataTypes.INTEGER, defaultValue: 999999 },
        createdAt: { type: DataTypes.DATE, defaultValue: DataTypes.NOW }
    });

    // Phase 3: Attendance
    const XlAttendance = sequelize.define('xl_attendance', {
        _id: { type: DataTypes.STRING, primaryKey: true, defaultValue: generateId },
        employeeId: { type: DataTypes.STRING, allowNull: false },
        date: { type: DataTypes.STRING, allowNull: false }, // "YYYY-MM-DD"
        punchInTime: { type: DataTypes.STRING },
        punchInLat: { type: DataTypes.FLOAT },
        punchInLng: { type: DataTypes.FLOAT },
        punchOutTime: { type: DataTypes.STRING },
        punchOutLat: { type: DataTypes.FLOAT },
        punchOutLng: { type: DataTypes.FLOAT },
        status: { type: DataTypes.STRING, defaultValue: 'Present' },
        dayRemarks: { type: DataTypes.TEXT },
        daySubmitted: { type: DataTypes.BOOLEAN, defaultValue: false },
        // excelRowIndex: { type: DataTypes.INTEGER, defaultValue: 999999 },
        createdAt: { type: DataTypes.DATE, defaultValue: DataTypes.NOW }
    });

    // Phase 3: Leave Request
    
    const XlLeaveType = sequelize.define('xl_leave_type', {
        _id: { type: DataTypes.STRING, primaryKey: true, defaultValue: generateId },
        name: { type: DataTypes.STRING, allowNull: false },
        code: { type: DataTypes.STRING, allowNull: false },
        description: { type: DataTypes.TEXT },
        isPaid: { type: DataTypes.BOOLEAN, defaultValue: true },
        createdAt: { type: DataTypes.DATE, defaultValue: DataTypes.NOW }
    });

    const XlAssignedLeave = sequelize.define('xl_assigned_leave', {
        _id: { type: DataTypes.STRING, primaryKey: true, defaultValue: generateId },
        employeeId: { type: DataTypes.STRING, allowNull: false },
        year: { type: DataTypes.STRING, allowNull: false }, // e.g. "2026-2027"
        leaveType: { type: DataTypes.STRING, allowNull: false }, // E.g., "Casual Leave" or type _id
        assigned: { type: DataTypes.INTEGER, defaultValue: 0 },
        used: { type: DataTypes.INTEGER, defaultValue: 0 },
        createdAt: { type: DataTypes.DATE, defaultValue: DataTypes.NOW }
    });

    const XlLeaveTemplate = sequelize.define('xl_leave_template', {
        _id: { type: DataTypes.STRING, primaryKey: true, defaultValue: generateId },
        name: { type: DataTypes.STRING, allowNull: false },
        description: { type: DataTypes.TEXT },
        payload: { type: DataTypes.TEXT }, // JSON string of [{leaveType, count}]
        createdAt: { type: DataTypes.DATE, defaultValue: DataTypes.NOW }
    });

    const XlLeave = sequelize.define('xl_leave', {
        _id: { type: DataTypes.STRING, primaryKey: true, defaultValue: generateId },
        employeeId: { type: DataTypes.STRING, allowNull: false },
        startDate: { type: DataTypes.STRING, allowNull: false },
        endDate: { type: DataTypes.STRING, allowNull: false },
        leaveType: { type: DataTypes.STRING }, // Sick, Casual, Paid
        reason: { type: DataTypes.TEXT },
        status: { type: DataTypes.STRING, defaultValue: 'Pending' }, // Pending / Approved / Rejected
        adminRemarks: { type: DataTypes.TEXT },
        approvedBy: { type: DataTypes.STRING },
        // excelRowIndex: { type: DataTypes.INTEGER, defaultValue: 999999 },
        createdAt: { type: DataTypes.DATE, defaultValue: DataTypes.NOW }
    });

    // Phase 3: Expense
    const XlExpense = sequelize.define('xl_expense', {
        _id: { type: DataTypes.STRING, primaryKey: true, defaultValue: generateId },
        employeeId: { type: DataTypes.STRING, allowNull: false },
        date: { type: DataTypes.STRING, allowNull: false },
        amount: { type: DataTypes.FLOAT, allowNull: false },
        category: { type: DataTypes.STRING }, // Travel, DA, Hotel, Misc
        remarks: { type: DataTypes.TEXT },
        receiptImage: { type: DataTypes.STRING },
        status: { type: DataTypes.STRING, defaultValue: 'Pending' },
        // excelRowIndex: { type: DataTypes.INTEGER, defaultValue: 999999 },
        createdAt: { type: DataTypes.DATE, defaultValue: DataTypes.NOW }
    });

    // Phase 3: Backlog Request
    const XlBacklogRequest = sequelize.define('xl_backlog_request', {
        _id: { type: DataTypes.STRING, primaryKey: true, defaultValue: generateId },
        employeeId: { type: DataTypes.STRING, allowNull: false },
        date: { type: DataTypes.STRING, allowNull: false }, // The past date requested to unlock
        reason: { type: DataTypes.TEXT },
        status: { type: DataTypes.STRING, defaultValue: 'Pending' }, // Pending / Approved / Rejected
        adminRemarks: { type: DataTypes.TEXT },
        approvedBy: { type: DataTypes.STRING },
        // excelRowIndex: { type: DataTypes.INTEGER, defaultValue: 999999 },
        createdAt: { type: DataTypes.DATE, defaultValue: DataTypes.NOW }
    });

    // Phase 3: Call Plan
    const XlCallPlan = sequelize.define('xl_call_plan', {
        _id: { type: DataTypes.STRING, primaryKey: true, defaultValue: generateId },
        employeeId: { type: DataTypes.STRING, allowNull: false },
        date: { type: DataTypes.STRING, allowNull: false },
        doctors: { type: DataTypes.TEXT, defaultValue: '[]' }, chemists: { type: DataTypes.TEXT, defaultValue: '[]' }, stockists: { type: DataTypes.TEXT, defaultValue: '[]' }, // JSON array of doctor IDs
          status: { type: DataTypes.STRING, defaultValue: 'Pending' },
          adminRemarks: { type: DataTypes.TEXT },
        approvedBy: { type: DataTypes.STRING },
        // excelRowIndex: { type: DataTypes.INTEGER, defaultValue: 999999 },
        createdAt: { type: DataTypes.DATE, defaultValue: DataTypes.NOW }
    });

    // Phase 4: Performance Analysis
    const XlPerformanceAnalysis = sequelize.define('xl_performance_analysis', {
        _id: { type: DataTypes.STRING, primaryKey: true, defaultValue: generateId },
        employeeId: { type: DataTypes.STRING, allowNull: false },
        month: { type: DataTypes.STRING, allowNull: false },
        year: { type: DataTypes.STRING, allowNull: false },
        
        // JSON arrays storing [{ entityId, entityName, entityType, week1: { planned, achieved }, ... }]
        brandData: { type: DataTypes.TEXT, defaultValue: '[]' },
        roiData: { type: DataTypes.TEXT, defaultValue: '[]' },
        accountData: { type: DataTypes.TEXT, defaultValue: '[]' },
        keyCustomerData: { type: DataTypes.TEXT, defaultValue: '[]' },
        outstandingData: { type: DataTypes.TEXT, defaultValue: '[]' },
        
        planningSubmittedAt: { type: DataTypes.DATE },
        unlockRequested: { type: DataTypes.BOOLEAN, defaultValue: false },
        status: { type: DataTypes.STRING, defaultValue: 'Pending' },
        approvedAt: { type: DataTypes.DATE },
        approvedBy: { type: DataTypes.STRING },
        adminRemarks: { type: DataTypes.TEXT },
        createdAt: { type: DataTypes.DATE, defaultValue: DataTypes.NOW }
    });

    const XlProductCategory = sequelize.define('xl_product_category', {
        _id: { type: DataTypes.STRING, primaryKey: true, defaultValue: generateId },
        uid: { type: DataTypes.STRING },
        categoryName: { type: DataTypes.STRING, allowNull: false },
        // excelRowIndex: { type: DataTypes.INTEGER, defaultValue: 999999 },
        createdAt: { type: DataTypes.DATE, defaultValue: DataTypes.NOW }
    });

    const XlProductType = sequelize.define('xl_product_type', {
        _id: { type: DataTypes.STRING, primaryKey: true, defaultValue: generateId },
        uid: { type: DataTypes.STRING },
        typeName: { type: DataTypes.STRING, allowNull: false },
        // excelRowIndex: { type: DataTypes.INTEGER, defaultValue: 999999 },
        createdAt: { type: DataTypes.DATE, defaultValue: DataTypes.NOW }
    });

    const XlProduct = sequelize.define('xl_product', {
        _id: { type: DataTypes.STRING, primaryKey: true, defaultValue: generateId },
        uid: { type: DataTypes.STRING },
        productName: { type: DataTypes.STRING, allowNull: false },
        composition: { type: DataTypes.STRING },
        category: { type: DataTypes.STRING },
        type: { type: DataTypes.STRING },
        manufacturer: { type: DataTypes.STRING },
        packaging: { type: DataTypes.STRING },
        mrp: { type: DataTypes.FLOAT },
        pts: { type: DataTypes.FLOAT },
        ptr: { type: DataTypes.FLOAT },
        purchaseCost: { type: DataTypes.FLOAT, defaultValue: 0 },
        transportCost: { type: DataTypes.FLOAT, defaultValue: 0 },
        marginPercent: { type: DataTypes.FLOAT, defaultValue: 0 },
        division: { type: DataTypes.STRING },
        gst: { type: DataTypes.FLOAT },
        stock: { type: DataTypes.INTEGER, defaultValue: 0 },
        // excelRowIndex: { type: DataTypes.INTEGER, defaultValue: 999999 },
        createdAt: { type: DataTypes.DATE, defaultValue: DataTypes.NOW }
    });

    const XlProductSupplier = sequelize.define('xl_product_supplier', {
        _id: { type: DataTypes.STRING, primaryKey: true, defaultValue: generateId },
        uid: { type: DataTypes.STRING },
        supplierName: { type: DataTypes.STRING, allowNull: false },
        // excelRowIndex: { type: DataTypes.INTEGER, defaultValue: 999999 },
        createdAt: { type: DataTypes.DATE, defaultValue: DataTypes.NOW }
    });

    const XlInventory = sequelize.define('xl_inventory', {
        _id: { type: DataTypes.STRING, primaryKey: true, defaultValue: generateId },
        uid: { type: DataTypes.STRING },
        date: { type: DataTypes.DATE },
        supplier: { type: DataTypes.STRING },
        product: { type: DataTypes.STRING },
        unitPrice: { type: DataTypes.FLOAT },
        quantity: { type: DataTypes.INTEGER },
        totalPrice: { type: DataTypes.FLOAT },
        batchNumber: { type: DataTypes.STRING },
        expiryDate: { type: DataTypes.DATE },
        fileUrl: { type: DataTypes.STRING },
        // excelRowIndex: { type: DataTypes.INTEGER, defaultValue: 999999 },
        createdAt: { type: DataTypes.DATE, defaultValue: DataTypes.NOW }
    });

    const XlTravelAllowance = sequelize.define('xl_travel_allowance', {
        _id: { type: DataTypes.STRING, primaryKey: true, defaultValue: generateId },
        state: { type: DataTypes.STRING, allowNull: false },
        designation: { type: DataTypes.STRING, allowNull: false },
        fromDistance: { type: DataTypes.INTEGER, allowNull: false },
        toDistance: { type: DataTypes.INTEGER, allowNull: false },
        allowancePerKm: { type: DataTypes.FLOAT, allowNull: false },
        // excelRowIndex: { type: DataTypes.INTEGER, defaultValue: 999999 },
        createdAt: { type: DataTypes.DATE, defaultValue: DataTypes.NOW }
    });

    
    const XlTarget = sequelize.define('xl_target', {
        _id: { type: DataTypes.STRING, primaryKey: true, defaultValue: generateId },
        employeeId: { type: DataTypes.STRING },
        headquarter: { type: DataTypes.STRING, set(val) { if(val) this.setDataValue('headquarter', val.toUpperCase().trim()); } },
        userName: { type: DataTypes.STRING },
        targetPeriod: { type: DataTypes.STRING, allowNull: false },
        month: { type: DataTypes.STRING },
        year: { type: DataTypes.STRING, allowNull: false },
        allocationType: { type: DataTypes.STRING, allowNull: false },
        lumpSumAmount: { type: DataTypes.FLOAT, defaultValue: 0 },
        productTargets: { type: DataTypes.JSON, defaultValue: [] },
        totalProductAmount: { type: DataTypes.FLOAT, defaultValue: 0 },
        // excelRowIndex: { type: DataTypes.INTEGER, defaultValue: 999999 },
        createdAt: { type: DataTypes.DATE, defaultValue: DataTypes.NOW }
    });

    const XlOutStationAllowance = sequelize.define('xl_out_station_allowance', {
        _id: { type: DataTypes.STRING, primaryKey: true, defaultValue: generateId },
        state: { type: DataTypes.STRING, allowNull: false },
        designation: { type: DataTypes.STRING, allowNull: false },
        category: { type: DataTypes.STRING, allowNull: false }, // e.g., 'Hotel', 'Food'
        amount: { type: DataTypes.FLOAT, allowNull: false },
        // excelRowIndex: { type: DataTypes.INTEGER, defaultValue: 999999 },
        createdAt: { type: DataTypes.DATE, defaultValue: DataTypes.NOW }
    });

    const XlGlobalSettings = sequelize.define('xl_global_settings', {
        _id: { type: DataTypes.STRING, primaryKey: true, defaultValue: () => Math.random().toString(36).substr(2, 9) },
        settings: { type: DataTypes.JSON, defaultValue: {} },
        updatedBy: { type: DataTypes.STRING },
        createdAt: { type: DataTypes.DATE, defaultValue: DataTypes.NOW },
        updatedAt: { type: DataTypes.DATE, defaultValue: DataTypes.NOW }
    });

    const XlHoliday = sequelize.define('xl_holiday', {
        _id: { type: DataTypes.STRING, primaryKey: true, defaultValue: () => Math.random().toString(36).substr(2, 9) },
        date: { type: DataTypes.DATEONLY, allowNull: false },
        type: { type: DataTypes.STRING, allowNull: false },
        state: { type: DataTypes.STRING },
        title: { type: DataTypes.STRING, allowNull: false },
        createdAt: { type: DataTypes.DATE, defaultValue: DataTypes.NOW }
    });

    
    const XlPrimarySalesItem = sequelize.define('xl_primary_sales_item', {
        id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
        saleId: { type: DataTypes.STRING, references: { model: 'xl_primary_sales', key: '_id' }, onDelete: 'CASCADE' },
        product: { type: DataTypes.STRING },
        productId: { type: DataTypes.STRING },
        qty: { type: DataTypes.INTEGER },
        basePrice: { type: DataTypes.FLOAT },
        priceType: { type: DataTypes.STRING },
        free: { type: DataTypes.INTEGER },
        discount: { type: DataTypes.FLOAT },
        exp: { type: DataTypes.INTEGER },
        purcRtn: { type: DataTypes.INTEGER },
        rtnPriceType: { type: DataTypes.STRING },
        rtnPrice: { type: DataTypes.FLOAT }
    });

    XlPrimarySales.hasMany(XlPrimarySalesItem, { foreignKey: 'saleId', as: 'items', onDelete: 'CASCADE' });
    XlPrimarySalesItem.belongsTo(XlPrimarySales, { foreignKey: 'saleId' });

    
    const XlSecondarySalesItem = sequelize.define('xl_secondary_sales_item', {
        id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
        saleId: { type: DataTypes.STRING, references: { model: 'xl_secondary_sales', key: '_id' }, onDelete: 'CASCADE' },
        product: { type: DataTypes.STRING },
        productId: { type: DataTypes.STRING },
        qty: { type: DataTypes.INTEGER },
        salesQty: { type: DataTypes.INTEGER },
        basePrice: { type: DataTypes.FLOAT },
        customPrice: { type: DataTypes.FLOAT },
        priceType: { type: DataTypes.STRING },
        selectedPriceType: { type: DataTypes.STRING },
        openingQty: { type: DataTypes.INTEGER },
        receivedQty: { type: DataTypes.INTEGER },
        free: { type: DataTypes.INTEGER },
        freeStocks: { type: DataTypes.INTEGER },
        closingQty: { type: DataTypes.INTEGER }
    });

    XlSecondarySales.hasMany(XlSecondarySalesItem, { foreignKey: 'saleId', as: 'items', onDelete: 'CASCADE' });
    XlSecondarySalesItem.belongsTo(XlSecondarySales, { foreignKey: 'saleId' });

    const XlCostCenter = sequelize.define('xl_cost_center', {
        _id: { type: DataTypes.STRING, primaryKey: true, defaultValue: generateId },
        type: { type: DataTypes.STRING, allowNull: false }, // EMPLOYEE, DOCTOR, STOCKIST, CHEMIST, MISCELLANEOUS
        month: { type: DataTypes.STRING, allowNull: false }, // e.g. 'Oct, 2026' or 'Oct'
        year: { type: DataTypes.STRING, allowNull: false }, // '2026'
        hq: { type: DataTypes.STRING },
        entityId: { type: DataTypes.STRING },
        entityName: { type: DataTypes.STRING, allowNull: false },
        amount: { type: DataTypes.FLOAT, defaultValue: 0 },
        breakdown: { type: DataTypes.TEXT }, // JSON string with details like { salary, da, ta, hotel, misc }
        remarks: { type: DataTypes.TEXT },
        status: { type: DataTypes.STRING, defaultValue: 'Active' },
        createdAt: { type: DataTypes.DATE, defaultValue: DataTypes.NOW }
    });

    const XlProfitCenter = sequelize.define('xl_profit_center', {
        _id: { type: DataTypes.STRING, primaryKey: true, defaultValue: generateId },
        type: { type: DataTypes.STRING, defaultValue: 'PRODUCT' }, // PRODUCT, ROI
        month: { type: DataTypes.STRING, allowNull: false },
        year: { type: DataTypes.STRING, allowNull: false },
        hq: { type: DataTypes.STRING },
        productId: { type: DataTypes.STRING },
        productName: { type: DataTypes.STRING, allowNull: false },
        priceType: { type: DataTypes.STRING, defaultValue: 'PTS' }, // PTS, PTR, MRP, CUS
        unitPrice: { type: DataTypes.FLOAT, defaultValue: 0 },
        quantity: { type: DataTypes.FLOAT, defaultValue: 0 },
        totalValue: { type: DataTypes.FLOAT, defaultValue: 0 },
        mrp: { type: DataTypes.FLOAT, defaultValue: 0 },
        pts: { type: DataTypes.FLOAT, defaultValue: 0 },
        ptr: { type: DataTypes.FLOAT, defaultValue: 0 },
        cus: { type: DataTypes.FLOAT, defaultValue: 0 },
        purchaseCost: { type: DataTypes.FLOAT, defaultValue: 0 },
        transportCost: { type: DataTypes.FLOAT, defaultValue: 0 },
        marginPercent: { type: DataTypes.FLOAT, defaultValue: 0 },
        totalUnitCost: { type: DataTypes.FLOAT, defaultValue: 0 },
        actualProfit: { type: DataTypes.FLOAT, defaultValue: 0 },
        remarks: { type: DataTypes.TEXT },
        createdAt: { type: DataTypes.DATE, defaultValue: DataTypes.NOW }
    });

    const XlWorkspaceTask = sequelize.define('xl_workspace_task', {
        _id: { type: DataTypes.STRING, primaryKey: true, defaultValue: generateId },
        title: { type: DataTypes.STRING, allowNull: false },
        meetingType: { type: DataTypes.STRING, defaultValue: 'individual' },
        meetingMode: { type: DataTypes.STRING, defaultValue: 'Google Meet' },
        assignedTo: { type: DataTypes.STRING, allowNull: false },
        assignedToEmail: { type: DataTypes.TEXT, defaultValue: '' },
        assignedToUserId: { type: DataTypes.STRING, defaultValue: '' },
        meetingWith: { type: DataTypes.STRING, allowNull: false },
        meetingWithEmail: { type: DataTypes.TEXT, defaultValue: '' },
        meetingDate: { type: DataTypes.STRING, allowNull: false },
        meetingTime: { type: DataTypes.STRING, allowNull: false },
        meetLink: { type: DataTypes.STRING, defaultValue: '' },
        agenda: { type: DataTypes.TEXT, defaultValue: '' },
        status: { type: DataTypes.STRING, defaultValue: 'scheduled' },
        markedTo: { type: DataTypes.TEXT, defaultValue: '[]' },
        updatesLog: { type: DataTypes.TEXT, defaultValue: '[]' },
        taskItems: { type: DataTypes.TEXT, defaultValue: '[]' },
        region: { type: DataTypes.STRING, defaultValue: '' },
        createdByName: { type: DataTypes.STRING, defaultValue: '' },
        createdByEmail: { type: DataTypes.STRING, defaultValue: '' },
        createdByRole: { type: DataTypes.STRING, defaultValue: 'admin' },
        closedAt: { type: DataTypes.DATE, allowNull: true },
        createdAt: { type: DataTypes.DATE, defaultValue: DataTypes.NOW }
    });

    return {
        XlCostCenter,
        XlProfitCenter,
        XlHoliday,
        XlDoctor,
        XlChemist,
        XlStockist, XlDoctorControl,
        XlState,
        XlHQ,
        XlCity,
        XlRoute,
        XlDivision,
        XlDesignation,
        XlUser,
        XlAdmin,
        XlTourProgram,
        XlDCR,
        XlAttendance,
        XlLeave,
        XlLeaveType,
        XlAssignedLeave,
        XlLeaveTemplate,
        XlExpense,
        XlBacklogRequest,
        XlCallPlan,
        XlPerformanceAnalysis,
        XlNotification,
        XlAnnouncement,
        XlProductCategory,
        XlProductType,
        XlProduct,
        XlProductSupplier,
        XlInventory,
        XlTravelAllowance,
        XlOutStationAllowance,
        XlGeoFencing,
        XlGlobalSettings,
        XlSample, XlGift, XlPrimarySales, XlSecondarySales, XlVacancyLog, XlTarget, XlWorkspaceTask
    , XlPrimarySalesItem , XlSecondarySalesItem};
};
