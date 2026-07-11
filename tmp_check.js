
                                const TeacherPortal = {
                                    root: null,
                                    currentSection: 'overview',
                                    sections: [
                                        { key: 'overview', label: 'Overview' },
                                        { key: 'classRoster', label: 'Class Roster' },
                                        { key: 'timetable', label: 'Timetable' },
                                        { key: 'lessonPlans', label: 'Lesson Plans' },
                                        { key: 'attendance', label: 'Attendance' },
                                        { key: 'gradebook', label: 'Gradebook' },
                                        { key: 'messages', label: 'Messages' },
                                        { key: 'reports', label: 'Reports' },
                                        { key: 'wellness', label: 'Student Wellness' },
                                        { key: 'assignments', label: 'Assignments' },
                                        { key: 'calendar', label: 'Calendar' },
                                        { key: 'resources', label: 'Resources' }
                                    ],

                                    init() {
                                        this.root = document.getElementById('teacher-portal');
                                        if (!this.root) return;
                                        this.render();
                                    },

                                    getCurrentUser() {
                                        return StaffSystem.getCurrentUser();
                                    },

                                    getTeacherClasses() {
                                        const user = this.getCurrentUser();
                                        if (!user) return [];
                                        const fullName = `${user.firstName} ${user.lastName}`.trim().toLowerCase();
                                        return state.classes.filter(cls => String(cls.teacher).toLowerCase().includes(fullName) || String(cls.teacher).toLowerCase() === fullName);
                                    },

                                    getClassRoster() {
                                        const classes = this.getTeacherClasses();
                                        return classes.flatMap(cls => (cls.students || []).map(student => ({ ...student, className: cls.name })));
                                    },

                                    render() {
                                        this.renderProfile();
                                        this.renderNav();
                                        this.renderSection(this.currentSection);
                                    },

                                    renderProfile() {
                                        const user = this.getCurrentUser();
                                        const nameEl = document.getElementById('teacher-portal-name');
                                        const classesEl = document.getElementById('teacher-portal-classes');
                                        const avatarEl = document.getElementById('teacher-portal-avatar');
                                        if (nameEl) nameEl.textContent = user ? `${user.firstName} ${user.lastName}` : 'Teacher Portal';
                                        const classes = this.getTeacherClasses();
                                        if (classesEl) classesEl.textContent = classes.length ? `Teaching: ${classes.map(cls => cls.name).join(', ')}` : 'Sign in to view assigned classes.';
                                        if (avatarEl) avatarEl.textContent = user ? (user.firstName || 'T').charAt(0).toUpperCase() : 'T';
                                    },

                                    renderNav() {
                                        const nav = document.getElementById('teacher-portal-nav');
                                        if (!nav) return;
                                        nav.innerHTML = this.sections.map(section => `
                                            <button type="button" class="stakeholder-app-nav-button${section.key === this.currentSection ? ' active' : ''}" data-section="${section.key}" onclick="TeacherPortal.switchSection('${section.key}')">${section.label}</button>
                                        `).join('');
                                    },

                                    switchSection(section) {
                                        this.currentSection = section;
                                        this.renderNav();
                                        this.renderSection(section);
                                    },

                                    renderSection(section) {
                                        const content = document.getElementById('teacher-portal-content');
                                        if (!content) return;
                                        const user = StaffSystem.getCurrentUser();
                                    if (!user || user.role !== 'teacher') {
                                        content.innerHTML = `
                                            <div style="text-align:center; color:#475569;">
                                                <h3>Teacher sign in required</h3>
                                                <p style="margin:10px 0 14px;">Please sign in with your teacher credentials to access the portal.</p>
                                                <button class="btn btn-primary" type="button" onclick="StaffSystem.openLoginModal()">Login</button>
                                            </div>
                                        `;
                                        return;
                                    }
                                    switch (section) {
                                            case 'classRoster': content.innerHTML = this.sectionClassRoster(); break;
                                            case 'timetable':
                                                setTimeout(() => switchSection('timetable'), 0);
                                                return;
                                            case 'lessonPlans': content.innerHTML = this.sectionLessonPlans(); break;
                                            case 'attendance':
                                                setTimeout(() => switchSection('attendance'), 0);
                                                return;
                                            case 'gradebook':
                                                setTimeout(() => switchSection('grades'), 0);
                                                return;
                                            case 'messages': content.innerHTML = this.sectionMessages(); if (section === 'messages') StakeholderMessagingPanel.refreshCurrentTab('teacher'); break;
                                            case 'reports':
                                                setTimeout(() => switchSection('report'), 0);
                                                return;
                                            case 'wellness': content.innerHTML = this.sectionWellness(); break;
                                            case 'assignments': content.innerHTML = this.sectionAssignments(); break;
                                            case 'calendar': content.innerHTML = this.sectionCalendar(); break;
                                            case 'resources': content.innerHTML = this.sectionResources(); break;
                                            case 'overview':
                                            default:
                                                content.innerHTML = this.sectionOverview();
                                                break;
                                        }
                                    },

                                    sectionOverview() {
                                        const classes = this.getTeacherClasses();
                                        return `
                                            <div style="display:grid; gap:18px;">
                                                <div style="padding:18px; background:#f8fafc; border-radius:16px; border:1px solid #e2e8f0;">
                                                    <h3>Teacher Dashboard</h3>
                                                    <p style="margin:10px 0 0; color:#475569;">Your portal brings together your class roster, timetable, messages, and gradebook tools.</p>
                                                </div>
                                                <div style="display:grid; grid-template-columns:repeat(auto-fit, minmax(220px,1fr)); gap:16px;">
                                                    <div style="background:#ffffff; padding:18px; border-radius:16px; border:1px solid #e2e8f0;"><strong>Assigned Classes</strong><div style="margin-top:10px; color:#0f172a;">${classes.length ? classes.map(cls => cls.name).join(', ') : 'No classes assigned yet'}</div></div>
                                                    <div style="background:#ffffff; padding:18px; border-radius:16px; border:1px solid #e2e8f0;"><strong>Students</strong><div style="margin-top:10px; color:#0f172a;">${this.getClassRoster().length}</div></div>
                                                    <div style="background:#ffffff; padding:18px; border-radius:16px; border:1px solid #e2e8f0;"><strong>Next Task</strong><div style="margin-top:10px; color:#0f172a;">Review new assignments</div></div>
                                                </div>
                                            </div>
                                        `;
                                    },

                                    sectionClassRoster() {
                                        const roster = this.getClassRoster();
                                        if (!roster.length) return `<div style="color:#64748b;">No students found in your assigned classes.</div>`;
                                        return `
                                            <div style="display:grid; gap:18px;">
                                                <div style="padding:18px; background:#f8fafc; border-radius:16px; border:1px solid #e2e8f0;"><h3>Class Roster</h3><p style="margin:10px 0 0; color:#475569;">Review your assigned students and their class details.</p></div>
                                                <div style="overflow-x:auto; background:#ffffff; border:1px solid #e2e8f0; border-radius:16px;"><table style="width:100%; border-collapse:collapse; min-width:540px;"><thead style="background:#f1f5f9;"><tr><th style="padding:12px; text-align:left;">Name</th><th style="padding:12px; text-align:left;">Class</th><th style="padding:12px; text-align:left;">Roll</th></tr></thead><tbody>${roster.map(student => `<tr><td style="padding:12px; border-bottom:1px solid #e2e8f0;">${student.name}</td><td style="padding:12px; border-bottom:1px solid #e2e8f0;">${student.className}</td><td style="padding:12px; border-bottom:1px solid #e2e8f0;">${student.roll || 'N/A'}</td></tr>`).join('')}</tbody></table></div>
                                            </div>
                                        `;
                                    },

                                    sectionTimetable() {
                                        const classes = this.getTeacherClasses();
                                        return `
                                            <div style="display:grid; gap:18px;">
                                                <div style="padding:18px; background:#f8fafc; border-radius:16px; border:1px solid #e2e8f0;"><h3>Timetable</h3><p style="margin:10px 0 0; color:#475569;">Your teaching schedule is displayed below, with quick links to associated classes.</p></div>
                                                <div style="display:grid; gap:12px;">
                                                    ${classes.length ? classes.map(cls => `<div style="padding:18px; background:#ffffff; border-radius:16px; border:1px solid #e2e8f0;"><strong>${cls.name}</strong><div style="margin-top:10px; color:#475569;">Teacher: ${cls.teacher || 'N/A'}</div><div style="margin-top:10px; color:#475569;">Students: ${(cls.students || []).length}</div></div>`).join('') : '<div style="padding:18px; color:#64748b;">No timetable classes assigned yet.</div>'}
                                                </div>
                                            </div>
                                        `;
                                    },

                                    sectionLessonPlans() {
                                        return `
                                            <div style="display:grid; gap:18px;">
                                                <div style="padding:18px; background:#f8fafc; border-radius:16px; border:1px solid #e2e8f0;"><h3>Lesson Plans</h3><p style="margin:10px 0 0; color:#475569;">Create, review and share lesson plans with your classes.</p></div>
                                                <div style="display:grid; gap:12px;"><div style="padding:18px; background:#ffffff; border-radius:16px; border:1px solid #e2e8f0;">Lesson plan builder is available in the academic tools.</div></div>
                                            </div>
                                        `;
                                    },

                                    sectionAttendance() {
                                        return `
                                            <div style="display:grid; gap:18px;">
                                                <div style="padding:18px; background:#f8fafc; border-radius:16px; border:1px solid #e2e8f0;"><h3>Attendance</h3><p style="margin:10px 0 0; color:#475569;">Monitor attendance and follow up with absent students from the class roster.</p></div>
                                                <div style="padding:18px; background:#ffffff; border-radius:16px; border:1px solid #e2e8f0;"><strong>Note:</strong> Detailed attendance tools are available in the Attendance section of the main menu.</div>
                                            </div>
                                        `;
                                    },

                                    sectionGradebook() {
                                        const roster = this.getClassRoster();
                                        return `
                                            <div style="display:grid; gap:18px;">
                                                <div style="padding:18px; background:#f8fafc; border-radius:16px; border:1px solid #e2e8f0;"><h3>Gradebook</h3><p style="margin:10px 0 0; color:#475569;">Review student scores and update records using existing grade management tools.</p></div>
                                                <div style="overflow-x:auto; background:#ffffff; border-radius:16px; border:1px solid #e2e8f0;"><table style="width:100%; border-collapse:collapse;"><thead style="background:#f1f5f9;"><tr><th style="padding:12px; text-align:left;">Student</th><th style="padding:12px; text-align:left;">Class</th><th style="padding:12px; text-align:left;">Latest Score</th></tr></thead><tbody>${roster.slice(0, 6).map(student => `<tr><td style="padding:12px; border-bottom:1px solid #e2e8f0;">${student.name}</td><td style="padding:12px; border-bottom:1px solid #e2e8f0;">${student.className}</td><td style="padding:12px; border-bottom:1px solid #e2e8f0;">${student.marks ? 'Updated' : 'Pending'}</td></tr>`).join('') || '<tr><td colspan="3" style="padding:12px; color:#64748b;">No gradebook data available.</td></tr>'}</tbody></table></div>
                                            </div>
                                        `;
                                    },

                                    sectionMessages() {
                                        const user = this.getCurrentUser();
                                        if (!user) return `<div style="color:#64748b;">Please log in to see messages.</div>`;
                                        return getStakeholderMessagingHtml('teacher', 'Private Messaging', 'Send messages to parents, colleagues, and school administrators from your teacher portal.');
                                    },

                                    sendTeacherMessage() {
                                        alert('Use the messaging panel in the main app to send stakeholder messages.');
                                    },

                                    sectionReports() {
                                        return `
                                            <div style="display:grid; gap:18px;">
                                                <div style="padding:18px; background:#f8fafc; border-radius:16px; border:1px solid #e2e8f0;"><h3>Reports</h3><p style="margin:10px 0 0; color:#475569;">Generate attendance summaries, grade reports and student progress updates.</p></div>
                                                <div style="padding:18px; background:#ffffff; border-radius:16px; border:1px solid #e2e8f0;">Access report tools from the Assessments and Grades sections.</div>
                                            </div>
                                        `;
                                    },

                                    sectionWellness() {
                                        return `
                                            <div style="display:grid; gap:18px;">
                                                <div style="padding:18px; background:#f8fafc; border-radius:16px; border:1px solid #e2e8f0;"><h3>Student Wellness</h3><p style="margin:10px 0 0; color:#475569;">Track attendance, behaviour notes, and referrals for your students.</p></div>
                                                <div style="padding:18px; background:#ffffff; border-radius:16px; border:1px solid #e2e8f0;">Wellness details are managed by the Care & Welfare and Discipline modules.</div>
                                            </div>
                                        `;
                                    },

                                    sectionAssignments() {
                                        return `
                                            <div style="display:grid; gap:18px;">
                                                <div style="padding:18px; background:#f8fafc; border-radius:16px; border:1px solid #e2e8f0;"><h3>Assignments</h3><p style="margin:10px 0 0; color:#475569;">Create assignments, follow student work, and manage deadlines.</p></div>
                                                <div style="padding:18px; background:#ffffff; border-radius:16px; border:1px solid #e2e8f0;">Use the grading and assessment sections to record assignment outcomes.</div>
                                            </div>
                                        `;
                                    },

                                    sectionCalendar() {
                                        return `
                                            <div style="display:grid; gap:18px;">
                                                <div style="padding:18px; background:#f8fafc; border-radius:16px; border:1px solid #e2e8f0;"><h3>Calendar</h3><p style="margin:10px 0 0; color:#475569;">Review school events and deadlines for your classes.</p></div>
                                                <div style="display:grid; gap:12px;"><div style="padding:18px; background:#ffffff; border-radius:16px; border:1px solid #e2e8f0;">Jan 20: Parents meeting</div><div style="padding:18px; background:#ffffff; border-radius:16px; border:1px solid #e2e8f0;">Feb 10: Exam planning session</div></div>
                                            </div>
                                        `;
                                    },

                                    sectionResources() {
                                        return `
                                            <div style="display:grid; gap:18px;">
                                                <div style="padding:18px; background:#f8fafc; border-radius:16px; border:1px solid #e2e8f0;"><h3>Resources</h3><p style="margin:10px 0 0; color:#475569;">Access teaching materials, lesson templates and curriculum references.</p></div>
                                                <div style="display:grid; gap:12px;"><div style="padding:18px; background:#ffffff; border-radius:16px; border:1px solid #e2e8f0;">School curriculum resources and documents are available in the main Academics menu.</div></div>
                                            </div>
                                        `;
                                    }
                                };
                                TeacherPortal.init();
                            