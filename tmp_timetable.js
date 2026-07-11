const TimetableBuilder = {
        sortMode: 'recent',
        advancedVisible: false,
        selectionMode: 'cell',
        selectedCells: [],
        init() {
            state.timetables = state.timetables || [];
            state.nextTimetableId = state.nextTimetableId || 1;
            this.sortMode = 'recent';
            this.advancedVisible = false;
            this.ensureCurrentTimetable();
            this.renderTimetableList();
            this.renderTeacherDirectory();
        },

        ensureCurrentTimetable() {
            if (!state.timetables.length) {
                this.createTimetable('Default Timetable');
            } else if (!state.currentTimetableId) {
                state.currentTimetableId = state.timetables[0].id;
            }
            this.renderTimetableEditor();
        },

        createTimetable(name = '', type = 'general') {
            const title = name || `Timetable ${state.nextTimetableId}`;
            const defaults = { orientation: 'landscape', rows: 6, cols: 5 };
            if (type === 'exam') {
                defaults.rows = 5;
                defaults.cols = 3;
            } else if (type === 'class') {
                defaults.rows = 6;
                defaults.cols = 8;
            }
            const timetable = {
                id: state.nextTimetableId++,
                title,
                type: type,
                orientation: defaults.orientation,
                rows: defaults.rows,
                cols: defaults.cols,
                breakLabel: 'BREAK',
                breakColumn: null,
                periodDuration: 45,
                periodDurations: Array.from({ length: defaults.cols }, () => 45),
                startTime: '08:00',
                periodTimes: this.buildDefaultPeriodTimes(defaults.cols, Array.from({ length: defaults.cols }, () => 45), '08:00'),
                createdAt: new Date().toISOString(),
                updatedAt: new Date().toISOString(),
                rowLabels: Array.from({ length: defaults.rows }, (_, i) => `Row ${i + 1}`),
                colLabels: Array.from({ length: defaults.cols }, (_, i) => `Period ${i + 1}`),
                gridData: this.buildGridMatrix(defaults.rows, defaults.cols),
                mergedRanges: []
            };
            state.timetables.unshift(timetable);
            state.currentTimetableId = timetable.id;
            saveState();
            this.renderTimetableList();
            this.renderTimetableEditor();
            this.renderTeacherDirectory();
        },

        buildGridMatrix(rows, cols) {
            const matrix = [];
            for (let r = 0; r < rows; r++) {
                const row = [];
                for (let c = 0; c < cols; c++) {
                    row.push({ activities: [], teacher: '' });
                }
                matrix.push(row);
            }
            return matrix;
        },

        getCurrentTimetable() {
            const current = state.timetables.find(t => t.id === state.currentTimetableId);
            return current || state.timetables[0] || null;
        },

        setSelectionMode(mode) {
            this.selectionMode = mode || 'cell';
            this.clearSelection();
        },

        clearSelection() {
            this.selectedCells = [];
            this.renderTimetableEditor();
        },

        selectAll() {
            const current = this.getCurrentTimetable();
            if (!current) return;
            this.selectedCells = [];
            for (let r = 0; r < current.rows; r++) {
                for (let c = 0; c < current.cols; c++) {
                    this.selectedCells.push(`${r}:${c}`);
                }
            }
            this.renderTimetableEditor();
        },

        setBreakColumnFromSelection() {
            const current = this.getCurrentTimetable();
            if (!current || !this.selectedCells.length) return;
            const cols = this.selectedCells.map(key => Number(key.split(':')[1]));
            const uniqueCols = Array.from(new Set(cols));
            if (uniqueCols.length !== 1) {
                return alert('Please select a single column to set as the break column.');
            }
            current.breakColumn = uniqueCols[0];
            current.updatedAt = new Date().toISOString();
            saveState();
            this.renderTimetableEditor();
        },

        assignSelectedCells() {
            const current = this.getCurrentTimetable();
            if (!current || !this.selectedCells.length) return;
            const teacher = document.getElementById('timetable-assign-teacher')?.value.trim();
            const subject = document.getElementById('timetable-assign-subject')?.value.trim();
            if (!teacher && !subject) {
                return alert('Enter a subject or teacher to assign to the selected cells.');
            }
            this.selectedCells.forEach(key => {
                const [row, col] = key.split(':').map(Number);
                const cell = current.gridData[row][col] || { activities: [], teacher: '' };
                if (current.type === 'general') {
                    cell.activities = Array.isArray(cell.activities) ? cell.activities : (cell.subject ? [cell.subject] : []);
                    if (subject) {
                        if (cell.activities.length === 0) cell.activities.push(subject);
                        else cell.activities[0] = subject;
                    }
                    delete cell.subject;
                } else if (subject) {
                    cell.subject = subject;
                }
                // Do not assign teachers when timetable type is 'general'
                if (teacher && current.type !== 'general') cell.teacher = teacher;
                current.gridData[row][col] = cell;
            });
            current.updatedAt = new Date().toISOString();
            saveState();
            this.renderTimetableEditor();
            this.renderTeacherDirectory();
        },

        handleCellClick(row, col, event) {
            if (event.target.closest('input')) {
                return;
            }
            const current = this.getCurrentTimetable();
            if (!current) return;
            const key = `${row}:${col}`;
            if (this.selectionMode === 'cell') {
                const idx = this.selectedCells.indexOf(key);
                if (idx === -1) this.selectedCells.push(key); else this.selectedCells.splice(idx,1);
            } else if (this.selectionMode === 'row') {
                const keys = Array.from({length: current.cols}, (_,c)=>`${row}:${c}`);
                const allSelected = keys.every(k=>this.selectedCells.includes(k));
                if (allSelected) this.selectedCells = this.selectedCells.filter(k=>!keys.includes(k)); else this.selectedCells = Array.from(new Set(this.selectedCells.concat(keys)));
            } else if (this.selectionMode === 'col') {
                const keys = Array.from({length: current.rows}, (_,r)=>`${r}:${col}`);
                const allSelected = keys.every(k=>this.selectedCells.includes(k));
                if (allSelected) this.selectedCells = this.selectedCells.filter(k=>!keys.includes(k)); else this.selectedCells = Array.from(new Set(this.selectedCells.concat(keys)));
            } else if (this.selectionMode === 'range') {
                if (this.selectedCells.length !== 1) {
                    this.selectedCells = [key];
                } else {
                    const [startKey] = this.selectedCells;
                    const [startRow, startCol] = startKey.split(':').map(Number);
                    const rowStart = Math.min(startRow, row);
                    const rowEnd = Math.max(startRow, row);
                    const colStart = Math.min(startCol, col);
                    const colEnd = Math.max(startCol, col);
                    const keys = [];
                    for (let r = rowStart; r <= rowEnd; r++) {
                        for (let c = colStart; c <= colEnd; c++) {
                            keys.push(`${r}:${c}`);
                        }
                    }
                    this.selectedCells = keys;
                }
            }
            this.renderTimetableEditor();
        },

        selectTimetable(id) {
            state.currentTimetableId = Number(id);
            saveState();
            this.renderTimetableList();
            this.renderTimetableEditor();
            this.renderTeacherDirectory();
        },

        updateSetting(key, value) {
            const current = this.getCurrentTimetable();
            if (!current) return;
            if (key === 'name') {
                current.title = value;
            } else if (key === 'orientation') {
                current.orientation = value;
            } else if (key === 'breakColumn') {
                current.breakColumn = Number.isFinite(value) && value >= 0 && value < current.cols ? value : null;
            } else if (key === 'headerTitle') {
                current.headerTitle = value;
            } else if (key === 'periodDuration') {
                current.periodDuration = Number(value) || 0;
                current.periodDurations = Array.from({ length: current.cols }, () => current.periodDuration || 45);
                current.periodTimes = this.buildDefaultPeriodTimes(current.cols, current.periodDurations, current.startTime || '08:00');
            } else if (key === 'periodDurations') {
                const durations = this.parsePeriodDurations(value);
                if (durations.length >= current.cols) {
                    current.periodDurations = durations.slice(0, current.cols);
                } else if (durations.length > 0) {
                    current.periodDurations = Array.from({ length: current.cols }, (v, i) => durations[i] || current.periodDuration || 45);
                }
                current.periodTimes = this.buildDefaultPeriodTimes(current.cols, current.periodDurations, current.startTime || '08:00');
            } else if (key === 'startTime') {
                current.startTime = value || current.startTime || '08:00';
                current.periodTimes = this.buildDefaultPeriodTimes(current.cols, current.periodDurations || Array.from({ length: current.cols }, () => current.periodDuration || 45), current.startTime);
            } else if (key === 'breakLabel') {
                current.breakLabel = value || 'BREAK';
            } else if (key === 'type') {
                current.type = value;
            }
            current.updatedAt = new Date().toISOString();
            saveState();
            this.renderTimetableList();
            this.renderTimetableEditor();
        },

        resizeGrid(rows, cols) {
            const current = this.getCurrentTimetable();
            if (!current) return;
            rows = Math.max(1, Math.min(30, rows || 1));
            cols = Math.max(1, Math.min(20, cols || 1));
            const newGrid = this.buildGridMatrix(rows, cols);

            for (let r = 0; r < Math.min(rows, current.rows); r++) {
                for (let c = 0; c < Math.min(cols, current.cols); c++) {
                    newGrid[r][c] = current.gridData[r][c] || { activities: [], teacher: '' };
                }
            }

            current.rows = rows;
            current.cols = cols;
            current.gridData = newGrid;
            current.rowLabels = this.resizeLabels(current.rowLabels, rows, 'Day');
            current.colLabels = this.resizeLabels(current.colLabels, cols, 'Period');
            const existingDurations = current.periodDurations || Array.from({ length: current.cols }, () => current.periodDuration || 45);
            current.periodDurations = Array.from({ length: cols }, (_, i) => existingDurations[i] || current.periodDuration || 45);
            current.periodTimes = this.buildDefaultPeriodTimes(cols, current.periodDurations, current.startTime || '08:00');
            if (current.breakColumn !== null && current.breakColumn >= cols) {
                current.breakColumn = null;
            }
            current.updatedAt = new Date().toISOString();
            saveState();
            this.renderTimetableEditor();
            this.renderTimetableList();
        },

        resizeLabels(labels, count, defaultPrefix) {
            const result = [];
            for (let i = 0; i < count; i++) {
                result.push(labels[i] || `${defaultPrefix} ${i + 1}`);
            }
            return result;
        },

        parsePeriodDurations(value) {
            if (!value) return [];
            return String(value).split(',').map(v => {
                const parsed = Number(v.trim());
                return parsed > 0 ? parsed : 45;
            });
        },

        buildDefaultPeriodTimes(cols, durations, startTime) {
            const times = [];
            let [hour, minute] = String(startTime || '08:00').split(':').map(Number);
            const scheduleDurations = Array.isArray(durations)
                ? [...durations, ...Array.from({ length: cols }, () => 45)].slice(0, cols)
                : Array.from({ length: cols }, () => Number(durations) || 45);
            for (let i = 0; i < cols; i++) {
                const duration = scheduleDurations[i] || 45;
                const start = `${hour.toString().padStart(2,'0')}:${minute.toString().padStart(2,'0')}`;
                minute += duration;
                while (minute >= 60) {
                    minute -= 60;
                    hour += 1;
                }
                const end = `${hour.toString().padStart(2,'0')}:${minute.toString().padStart(2,'0')}`;
                times.push({ start, end });
            }
            return times;
        },

        setCellData(row, col, field, value) {
            const current = this.getCurrentTimetable();
            if (!current) return;
            // For general timetables we do not allow setting teacher names via the cell UI
            if (field === 'teacher' && current.type === 'general') return;
            current.gridData[row][col][field] = value;
            current.updatedAt = new Date().toISOString();
            saveState();
            if (field === 'teacher') {
                this.renderTeacherDirectory();
            }
        },

        addCellActivity(row, col) {
            const current = this.getCurrentTimetable();
            if (!current) return;
            const cell = current.gridData[row][col] || { activities: [], teacher: '' };
            cell.activities = Array.isArray(cell.activities) ? cell.activities : (cell.subject ? [cell.subject] : []);
            cell.activities.push('');
            current.gridData[row][col] = cell;
            current.updatedAt = new Date().toISOString();
            saveState();
            this.renderTimetableEditor();
        },

        setCellActivity(row, col, index, value) {
            const current = this.getCurrentTimetable();
            if (!current) return;
            const cell = current.gridData[row][col];
            if (!cell) return;
            cell.activities = Array.isArray(cell.activities) ? cell.activities : (cell.subject ? [cell.subject] : []);
            cell.activities[index] = value;
            current.updatedAt = new Date().toISOString();
            saveState();
        },

        removeCellActivity(row, col, index) {
            const current = this.getCurrentTimetable();
            if (!current) return;
            const cell = current.gridData[row][col];
            if (!cell) return;
            cell.activities = Array.isArray(cell.activities) ? cell.activities : (cell.subject ? [cell.subject] : []);
            cell.activities.splice(index, 1);
            current.updatedAt = new Date().toISOString();
            saveState();
            this.renderTimetableEditor();
        },

        setLabel(type, index, value) {
            const current = this.getCurrentTimetable();
            if (!current) return;
            if (type === 'row') current.rowLabels[index] = value;
            if (type === 'col') current.colLabels[index] = value;
            current.updatedAt = new Date().toISOString();
            saveState();
            this.renderTimetableEditor();
        },

        getRangeInputs() {
            if (this.selectedCells && this.selectedCells.length) {
                const coords = this.selectedCells.map(key => key.split(':').map(Number));
                const rows = coords.map(([r]) => r);
                const cols = coords.map(([, c]) => c);
                return {
                    rowStart: Math.min(...rows),
                    rowEnd: Math.max(...rows),
                    colStart: Math.min(...cols),
                    colEnd: Math.max(...cols)
                };
            }
            const rowStart = Number(document.getElementById('timetable-range-row-start')?.value || 1) - 1;
            const rowEnd = Number(document.getElementById('timetable-range-row-end')?.value || 1) - 1;
            const colStart = Number(document.getElementById('timetable-range-col-start')?.value || 1) - 1;
            const colEnd = Number(document.getElementById('timetable-range-col-end')?.value || 1) - 1;
            return {
                rowStart: Math.min(rowStart, rowEnd),
                rowEnd: Math.max(rowStart, rowEnd),
                colStart: Math.min(colStart, colEnd),
                colEnd: Math.max(colStart, colEnd)
            };
        },

        getMergeRangeAt(row, col) {
            const current = this.getCurrentTimetable();
            if (!current) return null;
            return current.mergedRanges.find(range => row >= range.rowStart && row <= range.rowEnd && col >= range.colStart && col <= range.colEnd) || null;
        },

        isTopLeftOfMerge(row, col) {
            const range = this.getMergeRangeAt(row, col);
            return range && range.rowStart === row && range.colStart === col;
        },

        mergeRangePrompt() {
            const current = this.getCurrentTimetable();
            if (!current) return;
            const range = this.getRangeInputs();
            if (range.rowStart < 0 || range.colStart < 0 || range.rowEnd >= current.rows || range.colEnd >= current.cols) {
                return alert('Range is out of bounds.');
            }
            if (range.rowStart === range.rowEnd && range.colStart === range.colEnd) {
                return alert('Please select more than one cell to merge.');
            }
            this.mergeRange(range);
        },

        mergeRange(range) {
            const current = this.getCurrentTimetable();
            if (!current) return;
            current.mergedRanges = current.mergedRanges.filter(existing => {
                return existing.rowEnd < range.rowStart || existing.rowStart > range.rowEnd || existing.colEnd < range.colStart || existing.colStart > range.colEnd;
            });
            current.mergedRanges.push(range);
            current.updatedAt = new Date().toISOString();
            saveState();
            this.renderTimetableEditor();
        },

        unmergeRangePrompt() {
            const current = this.getCurrentTimetable();
            if (!current) return;
            const range = this.getRangeInputs();
            this.unmergeRange(range);
        },

        unmergeRange(range) {
            const current = this.getCurrentTimetable();
            if (!current) return;
            current.mergedRanges = current.mergedRanges.filter(existing => {
                return existing.rowStart !== range.rowStart || existing.rowEnd !== range.rowEnd || existing.colStart !== range.colStart || existing.colEnd !== range.colEnd;
            });
            current.updatedAt = new Date().toISOString();
            saveState();
            this.renderTimetableEditor();
        },

        insertRowPrompt() {
            const current = this.getCurrentTimetable();
            if (!current) return;
            const row = Number(prompt(`Insert before row number (1-${current.rows + 1}):`, `${current.rows + 1}`)) - 1;
            const label = prompt('Label for new row (optional):', 'New Row');
            if (isNaN(row) || row < 0 || row > current.rows) return alert('Invalid position');
            this.insertRow(row, label);
        },

        insertRow(position, label = '') {
            const current = this.getCurrentTimetable();
            if (!current) return;
            const newRow = this.buildGridMatrix(1, current.cols)[0];
            current.gridData.splice(position, 0, newRow);
            current.rows += 1;
            current.rowLabels.splice(position, 0, label || `Row ${position + 1}`);
            current.rowLabels = this.resizeLabels(current.rowLabels, current.rows, 'Row');
            current.mergedRanges = current.mergedRanges.map(range => ({
                ...range,
                rowStart: range.rowStart >= position ? range.rowStart + 1 : range.rowStart,
                rowEnd: range.rowEnd >= position ? range.rowEnd + 1 : range.rowEnd
            }));
            current.updatedAt = new Date().toISOString();
            saveState();
            this.renderTimetableEditor();
            this.renderTimetableList();
        },

        deleteRowPrompt() {
            const current = this.getCurrentTimetable();
            if (!current) return;
            const row = Number(prompt(`Delete row number (1-${current.rows}):`, '1')) - 1;
            if (isNaN(row) || row < 0 || row >= current.rows) return alert('Invalid row');
            this.deleteRow(row);
        },

        deleteRow(rowIndex) {
            const current = this.getCurrentTimetable();
            if (!current || current.rows <= 1) return;
            current.gridData.splice(rowIndex, 1);
            current.rows -= 1;
            current.rowLabels.splice(rowIndex, 1);
            current.rowLabels = this.resizeLabels(current.rowLabels, current.rows, 'Row');
            current.mergedRanges = current.mergedRanges
                .map(range => ({
                    ...range,
                    rowStart: range.rowStart > rowIndex ? range.rowStart - 1 : range.rowStart,
                    rowEnd: range.rowEnd > rowIndex ? range.rowEnd - 1 : range.rowEnd
                }))
                .filter(range => range.rowStart <= range.rowEnd);
            current.updatedAt = new Date().toISOString();
            saveState();
            this.renderTimetableEditor();
            this.renderTimetableList();
        },

        insertColumnPrompt() {
            const current = this.getCurrentTimetable();
            if (!current) return;
            const col = Number(prompt(`Insert before column number (1-${current.cols + 1}):`, `${current.cols + 1}`)) - 1;
            const label = prompt('Label for new column (optional):', 'New Period');
            if (isNaN(col) || col < 0 || col > current.cols) return alert('Invalid position');
            this.insertColumn(col, label);
        },

        insertColumn(position, label = '') {
            const current = this.getCurrentTimetable();
            if (!current) return;
            for (let r = 0; r < current.rows; r++) {
                current.gridData[r].splice(position, 0, { activities: [], teacher: '' });
            }
            current.cols += 1;
            current.colLabels.splice(position, 0, label || `Period ${position + 1}`);
            current.colLabels = this.resizeLabels(current.colLabels, current.cols, 'Period');
            current.mergedRanges = current.mergedRanges.map(range => ({
                ...range,
                colStart: range.colStart >= position ? range.colStart + 1 : range.colStart,
                colEnd: range.colEnd >= position ? range.colEnd + 1 : range.colEnd
            }));
            current.updatedAt = new Date().toISOString();
            saveState();
            this.renderTimetableEditor();
            this.renderTimetableList();
        },

        deleteColumnPrompt() {
            const current = this.getCurrentTimetable();
            if (!current) return;
            const col = Number(prompt(`Delete column number (1-${current.cols}):`, '1')) - 1;
            if (isNaN(col) || col < 0 || col >= current.cols) return alert('Invalid column');
            this.deleteColumn(col);
        },

        deleteColumn(colIndex) {
            const current = this.getCurrentTimetable();
            if (!current || current.cols <= 1) return;
            for (let r = 0; r < current.rows; r++) {
                current.gridData[r].splice(colIndex, 1);
            }
            current.cols -= 1;
            current.colLabels.splice(colIndex, 1);
            current.colLabels = this.resizeLabels(current.colLabels, current.cols, 'Period');
            current.mergedRanges = current.mergedRanges
                .map(range => ({
                    ...range,
                    colStart: range.colStart > colIndex ? range.colStart - 1 : range.colStart,
                    colEnd: range.colEnd > colIndex ? range.colEnd - 1 : range.colEnd
                }))
                .filter(range => range.colStart <= range.colEnd);
            current.updatedAt = new Date().toISOString();
            saveState();
            this.renderTimetableEditor();
            this.renderTimetableList();
        },

        clearRowPrompt() {
            const current = this.getCurrentTimetable();
            if (!current) return;
            const row = Number(prompt(`Clear row number (1-${current.rows}):`, '1')) - 1;
            if (isNaN(row) || row < 0 || row >= current.rows) return alert('Invalid row');
            this.clearRow(row);
        },

        clearRow(rowIndex) {
            const current = this.getCurrentTimetable();
            if (!current) return;
            for (let c = 0; c < current.cols; c++) {
                current.gridData[rowIndex][c] = { activities: [], teacher: '' };
            }
            current.updatedAt = new Date().toISOString();
            saveState();
            this.renderTimetableEditor();
            this.renderTeacherDirectory();
        },

        clearColumnPrompt() {
            const current = this.getCurrentTimetable();
            if (!current) return;
            const col = Number(prompt(`Clear column number (1-${current.cols}):`, '1')) - 1;
            if (isNaN(col) || col < 0 || col >= current.cols) return alert('Invalid column');
            this.clearColumn(col);
        },

        clearColumn(colIndex) {
            const current = this.getCurrentTimetable();
            if (!current) return;
            for (let r = 0; r < current.rows; r++) {
                current.gridData[r][colIndex] = { activities: [], teacher: '' };
            }
            current.updatedAt = new Date().toISOString();
            saveState();
            this.renderTimetableEditor();
            this.renderTeacherDirectory();
        },

        emptyColumnPrompt() {
            const current = this.getCurrentTimetable();
            if (!current) return;
            const col = Number(prompt(`Empty column number (1-${current.cols}):`, '1')) - 1;
            if (isNaN(col) || col < 0 || col >= current.cols) return alert('Invalid column');
            this.emptyColumn(col);
        },

        emptyColumn(colIndex) {
            const current = this.getCurrentTimetable();
            if (!current) return;
            for (let r = 0; r < current.rows; r++) {
                current.gridData[r][colIndex].subject = '';
                current.gridData[r][colIndex].teacher = '';
            }
            current.updatedAt = new Date().toISOString();
            saveState();
            this.renderTimetableEditor();
            this.renderTeacherDirectory();
        },

        renderTimetableList() {
            const list = document.getElementById('timetable-list');
            const search = document.getElementById('timetable-search')?.value.toLowerCase() || '';
            if (!list) return;
            let timetables = (state.timetables || []).slice();
            if (search) {
                timetables = timetables.filter(t => t.title.toLowerCase().includes(search));
            }
            if (this.sortMode === 'name') {
                timetables.sort((a, b) => a.title.localeCompare(b.title));
            } else if (this.sortMode === 'rows') {
                timetables.sort((a, b) => b.rows - a.rows);
            } else if (this.sortMode === 'cols') {
                timetables.sort((a, b) => b.cols - a.cols);
            } else {
                timetables.sort((a, b) => new Date(b.updatedAt) - new Date(a.updatedAt));
            }
            list.innerHTML = timetables.map(table => {
                const active = table.id === state.currentTimetableId ? 'background:#eef2ff; border-color:#c7d2fe;' : '';
                return `<button type="button" onclick="TimetableBuilder.selectTimetable(${table.id})" style="text-align:left; border:1px solid #cbd5e1; border-radius:12px; padding:12px; ${active}">
                    <div style="font-weight:700;">${table.title}</div>
                    <div style="font-size:12px; color:#64748b; margin-top:6px;">${table.rows} rows × ${table.cols} cols • ${table.orientation}</div>
                </button>`;
            }).join('') || '<div style="color:#64748b; padding:12px;">No timetables found.</div>';
        },

        renderTimetableEditor() {
            const wrapper = document.getElementById('timetable-grid-wrapper');
            const current = this.getCurrentTimetable();
            if (!wrapper) return;
            if (!current) {
                wrapper.innerHTML = '<div style="color:#64748b;">No timetable selected.</div>';
                return;
            }
            document.getElementById('timetable-name').value = current.title;
            document.getElementById('timetable-orientation').value = current.orientation;
            document.getElementById('timetable-rows').value = current.rows;
            document.getElementById('timetable-cols').value = current.cols;
            if (document.getElementById('timetable-break-column')) document.getElementById('timetable-break-column').value = current.breakColumn !== null ? current.breakColumn + 1 : '';
            if (document.getElementById('timetable-header')) document.getElementById('timetable-header').value = current.headerTitle || '';
            if (document.getElementById('timetable-duration')) document.getElementById('timetable-duration').value = current.periodDuration || '';
            if (document.getElementById('timetable-start-time')) document.getElementById('timetable-start-time').value = current.periodTimes?.[0]?.start || '08:00';
            if (document.getElementById('timetable-break-label')) document.getElementById('timetable-break-label').value = current.breakLabel || 'BREAK';

            let html = '';
            if (current.headerTitle) {
                html += `<div style="margin-bottom:8px;"><h2 style="margin:0;">${this.escapeHtml(current.headerTitle)}</h2>`;
                if (current.periodDuration) html += `<div style="color:#475569; font-size:13px;">Period duration: ${this.escapeHtml(String(current.periodDuration))} mins</div>`;
                html += '</div>';
            }
            html += '<div style="display:flex; align-items:center; justify-content:space-between; margin-bottom:14px; gap:10px; flex-wrap:wrap;"><div style="font-size:16px; font-weight:700;">Editing: ' + current.title + '</div><div style="color:#475569;">Updated: ' + new Date(current.updatedAt).toLocaleString() + '</div></div>';
            html += '<div style="overflow-x:auto; -webkit-overflow-scrolling:touch;">';
            const tableMin = Math.max(900, (current.cols || 0) * 220);
            html += '<table style="width:100%; border-collapse: collapse; text-align:left; min-width: ' + tableMin + 'px;">';
            html += '<thead><tr><th style="border:1px solid #cbd5e1; padding:10px; background:#f8fafc;">Day / Period</th>';
            current.colLabels.forEach((label, colIndex) => {
                const timeLabel = current.periodTimes?.[colIndex] ? `${current.periodTimes[colIndex].start} - ${current.periodTimes[colIndex].end}` : '';
                const isBreak = current.breakColumn === colIndex;
                const headerStyle = isBreak ? 'background:#fde68a;' : '';
                html += `<th style="border:1px solid #cbd5e1; padding:10px; background:#f8fafc; vertical-align:top; ${headerStyle}"><div style="display:flex; flex-direction:column; gap:6px;"><input value="${this.escapeHtml(label)}" oninput="TimetableBuilder.setLabel('col', ${colIndex}, this.value)" style="width:100%; background:transparent; border:0; font-weight:600;" /><div style="font-size:12px; color:#475569;">${this.escapeHtml(timeLabel)}</div></div></th>`;
            });
            html += '</tr></thead><tbody>';
            for (let rowIndex = 0; rowIndex < current.rows; rowIndex++) {
                html += `<tr><td style="border:1px solid #cbd5e1; padding:10px; vertical-align:top;"><input value="${this.escapeHtml(current.rowLabels[rowIndex] || '')}" oninput="TimetableBuilder.setLabel('row', ${rowIndex}, this.value)" style="width:100%; background:transparent; border:0; font-weight:600;" /></td>`;
                for (let colIndex = 0; colIndex < current.cols; colIndex++) {
                    const merge = this.getMergeRangeAt(rowIndex, colIndex);
                    if (merge && !(merge.rowStart === rowIndex && merge.colStart === colIndex)) {
                        continue;
                    }
                    let attrs = '';
                    let rowspan = 1;
                    let colspan = 1;
                    if (merge) {
                        rowspan = (merge.rowEnd - merge.rowStart) + 1;
                        colspan = (merge.colEnd - merge.colStart) + 1;
                        if (rowspan > 1) attrs += ` rowspan="${rowspan}"`;
                        if (colspan > 1) attrs += ` colspan="${colspan}"`;
                    }
                    const key = `${rowIndex}:${colIndex}`;
                    const selected = this.selectedCells.includes(key);
                    const selStyle = selected ? 'outline:3px solid rgba(59,130,246,0.35);' : '';
                    const cell = current.gridData[rowIndex][colIndex] || { activities: [], teacher: '' };
                    const isBreak = current.breakColumn === colIndex;
                    const timeLabel = current.periodTimes?.[colIndex] ? `${current.periodTimes[colIndex].start} - ${current.periodTimes[colIndex].end}` : '';
                    const highlightStyle = (this.highlightedTeacher && cell.teacher && cell.teacher.toLowerCase().includes(this.highlightedTeacher.toLowerCase())) ? 'background:#fffbeb; box-shadow: inset 0 0 0 2px #f97316;' : '';
                    html += `<td ${attrs} data-row="${rowIndex}" data-col="${colIndex}" onclick="TimetableBuilder.handleCellClick(${rowIndex}, ${colIndex}, event)" style="border:1px solid #cbd5e1; padding:10px; vertical-align:top; ${highlightStyle} ${selStyle}">`;
                    if (isBreak) {
                        html += `<div style="min-height:120px; display:flex; flex-direction:column; justify-content:center; align-items:center; gap:6px; padding:12px; background:#fef3c7; border-radius:12px; color:#92400e; font-weight:700;">${this.escapeHtml(current.breakLabel || 'BREAK')}<span style="font-size:12px; color:#78350f;">${this.escapeHtml(timeLabel)}</span></div>`;
                    } else {
                        if (current.type === 'general') {
                            const activities = Array.isArray(cell.activities) ? cell.activities : (cell.subject ? [cell.subject] : []);
                            html += `<div style="display:grid; gap:10px;">
                                <div style="display:flex; justify-content:space-between; align-items:center; gap:10px;"><div style="font-size:12px; color:#64748b;">${this.escapeHtml(timeLabel)}</div><button type="button" onclick="event.stopPropagation(); TimetableBuilder.addCellActivity(${rowIndex}, ${colIndex})" style="padding:6px 10px; border-radius:10px; border:1px solid #cbd5e1; background:#fff;">+ Add Activity</button></div>
                                <div style="display:grid; gap:8px;">`;
                            if (activities.length) {
                                html += activities.map((activity, activityIndex) => `
                                    <div style="display:flex; gap:8px; align-items:center;">
                                        <input value="${this.escapeHtml(activity)}" placeholder="Activity name (e.g. Basic 1)" oninput="TimetableBuilder.setCellActivity(${rowIndex}, ${colIndex}, ${activityIndex}, this.value)" style="flex:1; padding:8px; border-radius:10px; border:1px solid #cbd5e1;" />
                                        <button type="button" onclick="event.stopPropagation(); TimetableBuilder.removeCellActivity(${rowIndex}, ${colIndex}, ${activityIndex})" style="font-size:12px; padding:6px 10px; border:none; background:#fde8e8; color:#b91c1c; border-radius:8px;">Remove</button>
                                    </div>`).join('');
                            } else {
                                html += `<div style="font-size:13px; color:#475569; padding:12px; border:1px dashed #cbd5e1; border-radius:10px;">No activities yet. Use Add Activity to add Basic 1, Basic 2, etc.</div>`;
                            }
                            html += `</div></div>`;
                        } else {
                            html += `<div style="display:grid; gap:6px;">
                                <div style="font-size:12px; color:#64748b;">${this.escapeHtml(timeLabel)}</div>
                                <input value="${this.escapeHtml(cell.subject || (cell.activities && cell.activities[0]) || '')}" placeholder="Subject / Activity" oninput="TimetableBuilder.setCellData(${rowIndex}, ${colIndex}, 'subject', this.value)" style="width:100%; padding:8px; border-radius:10px; border:1px solid #cbd5e1;" />
                                <input value="${this.escapeHtml(cell.teacher)}" placeholder="Teacher" oninput="TimetableBuilder.setCellData(${rowIndex}, ${colIndex}, 'teacher', this.value)" style="width:100%; padding:8px; border-radius:10px; border:1px solid #cbd5e1;" />
                            </div>`;
                        }
                    }
                    html += '</td>';
                }
                html += '</tr>';
            }
            html += '</tbody></table></div>';
            wrapper.innerHTML = html;
        },

        escapeHtml(value) {
            return String(value || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
        },

        renderTeacherDirectory() {
            const wrapper = document.getElementById('timetable-teacher-directory');
            const current = this.getCurrentTimetable();
            if (!wrapper || !current) return;
            if (current.type === 'general') {
                wrapper.innerHTML = '<div style="color:#64748b;">Teachers not used for General timetables.</div>';
                return;
            }
            const map = new Map();
            current.gridData.flat().forEach(cell => {
                if (cell.teacher) {
                    const key = cell.teacher;
                    if (!map.has(key)) {
                        map.set(key, { teacher: cell.teacher });
                    }
                }
            });
            const entries = Array.from(map.values());
            wrapper.innerHTML = entries.length ? entries.map(entry => `
                <div style="border:1px solid #cbd5e1; border-radius:12px; padding:12px; background:#f8fafc;">
                    <div style="font-weight:700;">${this.escapeHtml(entry.teacher)}</div>
                </div>
            `).join('') : '<div style="color:#64748b;">No teachers added yet. Assign teachers in the grid.</div>';
        },

        addRowPrompt() {
            const label = prompt('Label for new row (leave empty for default):', 'New Row');
            const populate = confirm('Populate new row with sample data? OK = Yes, Cancel = No');
            this.addRow(populate, label);
        },

        addRow(populate = false, label = '') {
            const current = this.getCurrentTimetable();
            if (!current) return;
            const newRow = this.buildGridMatrix(1, current.cols)[0];
            if (populate) {
                for (let c = 0; c < current.cols; c++) {
                    if (current.type === 'general') {
                        newRow[c] = { activities: [`Activity ${current.rows + 1}.${c + 1}`], teacher: `Teacher ${String.fromCharCode(65 + (c % 6))}` };
                    } else {
                        newRow[c] = { subject: `Subject ${current.rows + 1}.${c + 1}`, teacher: `Teacher ${String.fromCharCode(65 + (c % 6))}` };
                    }
                }
            }
            current.gridData.push(newRow);
            current.rows = current.gridData.length;
            current.rowLabels = this.resizeLabels(current.rowLabels, current.rows, label || `Row ${current.rows}`);
            current.updatedAt = new Date().toISOString();
            saveState();
            this.renderTimetableEditor();
            this.renderTimetableList();
            this.renderTeacherDirectory();
        },

        addColumnPrompt() {
            const label = prompt('Label for new column (leave empty for default):', 'New Period');
            const populate = confirm('Populate new column with sample data? OK = Yes, Cancel = No');
            this.addColumn(populate, label);
        },

        addColumn(populate = false, label = '') {
            const current = this.getCurrentTimetable();
            if (!current) return;
            for (let r = 0; r < current.rows; r++) {
                current.gridData[r].push(this.buildGridMatrix(1,1)[0][0]);
                if (populate) {
                    if (current.type === 'general') {
                        current.gridData[r][current.cols] = { activities: [`Activity ${r + 1}.${current.cols + 1}`], teacher: `Teacher ${String.fromCharCode(65 + (current.cols % 6))}` };
                    } else {
                        current.gridData[r][current.cols] = { subject: `Subject ${r + 1}.${current.cols + 1}`, teacher: `Teacher ${String.fromCharCode(65 + (current.cols % 6))}` };
                    }
                }
            }
            current.cols = current.gridData[0].length;
            current.colLabels = this.resizeLabels(current.colLabels, current.cols, label || `Period ${current.cols}`);
            current.updatedAt = new Date().toISOString();
            saveState();
            this.renderTimetableEditor();
            this.renderTimetableList();
            this.renderTeacherDirectory();
        },

        assignTeacherToRowPrompt() {
            const current = this.getCurrentTimetable();
            if (!current) return;
            const row = Number(prompt(`Enter row number (1-${current.rows}) to assign:`,'1')) - 1;
            if (isNaN(row) || row < 0 || row >= current.rows) return alert('Invalid row');
            const name = prompt('Teacher name to assign to the row:','');
            if (!name) return;
            this.assignTeacherToRow(row, name);
        },

        assignTeacherToRow(rowIndex, name) {
            const current = this.getCurrentTimetable();
            if (!current) return;
            if (current.type === 'general') return alert('Cannot assign teachers for General timetables.');
            for (let c = 0; c < current.cols; c++) {
                current.gridData[rowIndex][c].teacher = name;
            }
            current.updatedAt = new Date().toISOString();
            saveState();
            this.renderTimetableEditor();
            this.renderTeacherDirectory();
        },

        assignTeacherToColumnPrompt() {
            const current = this.getCurrentTimetable();
            if (!current) return;
            const col = Number(prompt(`Enter column number (1-${current.cols}) to assign:`,'1')) - 1;
            if (isNaN(col) || col < 0 || col >= current.cols) return alert('Invalid column');
            const name = prompt('Teacher name to assign to the column:','');
            if (!name) return;
            this.assignTeacherToColumn(col, name);
        },

        assignTeacherToColumn(colIndex, name) {
            const current = this.getCurrentTimetable();
            if (!current) return;
            if (current.type === 'general') return alert('Cannot assign teachers for General timetables.');
            for (let r = 0; r < current.rows; r++) {
                current.gridData[r][colIndex].teacher = name;
            }
            current.updatedAt = new Date().toISOString();
            saveState();
            this.renderTimetableEditor();
            this.renderTeacherDirectory();
        },

        highlightedTeacher: '',
        highlightTeacherPrompt() {
            const name = prompt('Teacher name to highlight:','');
            if (name === null) return;
            this.highlightedTeacher = name.trim();
            this.renderTimetableEditor();
        },

        clearHighlight() {
            this.highlightedTeacher = '';
            this.renderTimetableEditor();
        },

        toggleAdvanced() {
            this.advancedVisible = !this.advancedVisible;
            const panel = document.getElementById('timetable-advanced-panel');
            if (panel) {
                panel.style.display = this.advancedVisible ? 'block' : 'none';
            }
        },

        clearCurrentGrid() {
            const current = this.getCurrentTimetable();
            if (!current) return;
            if (!confirm('Clear all timetable cells?')) return;
            current.gridData = this.buildGridMatrix(current.rows, current.cols);
            current.updatedAt = new Date().toISOString();
            saveState();
            this.renderTimetableEditor();
            this.renderTeacherDirectory();
        },

        autoFillSample() {
            const current = this.getCurrentTimetable();
            if (!current) return;
            current.gridData = this.buildGridMatrix(current.rows, current.cols).map((row, r) => row.map((cell, c) => (
                current.type === 'general' ? { activities: [`Activity ${r + 1}.${c + 1}`], teacher: `Teacher ${String.fromCharCode(65 + (c % 6))}` } : { subject: `Subject ${r + 1}.${c + 1}`, teacher: `Teacher ${String.fromCharCode(65 + (c % 6))}` }
            )));
            current.updatedAt = new Date().toISOString();
            saveState();
            this.renderTimetableEditor();
            this.renderTeacherDirectory();
        },

        duplicateCurrent() {
            const current = this.getCurrentTimetable();
            if (!current) return;
            const copy = JSON.parse(JSON.stringify(current));
            copy.id = state.nextTimetableId++;
            copy.title = `${current.title} Copy`;
            copy.createdAt = new Date().toISOString();
            copy.updatedAt = new Date().toISOString();
            state.timetables.unshift(copy);
            state.currentTimetableId = copy.id;
            saveState();
            this.renderTimetableList();
            this.renderTimetableEditor();
            this.renderTeacherDirectory();
        },

        deleteCurrent() {
            const current = this.getCurrentTimetable();
            if (!current) return;
            if (!confirm(`Delete timetable '${current.title}'?`)) return;
            state.timetables = state.timetables.filter(t => t.id !== current.id);
            state.currentTimetableId = state.timetables[0]?.id || null;
            saveState();
            this.renderTimetableList();
            this.renderTimetableEditor();
            this.renderTeacherDirectory();
        },

        setSort(mode) {
            this.sortMode = mode;
            this.renderTimetableList();
        },

        sortRows(criteria) {
            const current = this.getCurrentTimetable();
            if (!current) return;
            if (criteria === 'label') {
                const pairs = current.rowLabels.map((label, idx) => ({ label, row: current.gridData[idx] }));
                pairs.sort((a, b) => a.label.localeCompare(b.label));
                current.rowLabels = pairs.map(p => p.label);
                current.gridData = pairs.map(p => p.row);
            }
            current.updatedAt = new Date().toISOString();
            saveState();
            this.renderTimetableEditor();
        },

        sortColumns(criteria) {
            const current = this.getCurrentTimetable();
            if (!current) return;
            if (criteria === 'label') {
                const pairs = current.colLabels.map((label, idx) => ({ label, index: idx }));
                pairs.sort((a, b) => a.label.localeCompare(b.label));
                current.colLabels = pairs.map(p => p.label);
                current.gridData = current.gridData.map(row => pairs.map(p => row[p.index]));
            }
            current.updatedAt = new Date().toISOString();
            saveState();
            this.renderTimetableEditor();
        },

        swapOrientation() {
            const current = this.getCurrentTimetable();
            if (!current) return;
            current.orientation = current.orientation === 'landscape' ? 'portrait' : 'landscape';
            current.updatedAt = new Date().toISOString();
            saveState();
            this.renderTimetableEditor();
            this.renderTimetableList();
        },

        exportCurrent(format) {
            const current = this.getCurrentTimetable();
            if (!current) return;
            if (format === 'csv') {
                const csv = this.buildCsv(current);
                const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
                const url = URL.createObjectURL(blob);
                const link = document.createElement('a');
                link.href = url;
                link.download = `${current.title.replace(/[^a-z0-9]/gi, '_').toLowerCase()}.csv`;
                document.body.appendChild(link);
                link.click();
                document.body.removeChild(link);
                URL.revokeObjectURL(url);
            }
        },

        printCurrent() {
            const current = this.getCurrentTimetable();
            if (!current) return;
            const title = this.escapeHtml(current.title || 'Timetable');
            const subtitle = current.headerTitle ? this.escapeHtml(current.headerTitle) : '';
            const updated = new Date(current.updatedAt).toLocaleString();
            const cols = current.colLabels.map((label, index) => {
                const timeLabel = current.periodTimes?.[index] ? `${this.escapeHtml(current.periodTimes[index].start)} - ${this.escapeHtml(current.periodTimes[index].end)}` : '';
                return `<th style="border:1px solid #333; padding:10px; background:#f3f4f6;">${this.escapeHtml(label)}${timeLabel ? `<div style=\"font-size:12px; color:#475569; margin-top:6px;\">${timeLabel}</div>` : ''}</th>`;
            }).join('');
            const rows = current.gridData.map((row, rowIndex) => {
                const rowLabel = this.escapeHtml(current.rowLabels[rowIndex] || `Day ${rowIndex + 1}`);
                const cells = row.map((cell, colIndex) => {
                    const isBreak = current.breakColumn === colIndex;
                    if (isBreak) {
                        const breakLabel = this.escapeHtml(current.breakLabel || 'BREAK');
                        const timeLabel = current.periodTimes?.[colIndex] ? `${this.escapeHtml(current.periodTimes[colIndex].start)} - ${this.escapeHtml(current.periodTimes[colIndex].end)}` : '';
                        return `<td style="border:1px solid #333; padding:12px; background:#fde68a; text-align:center; font-weight:700;">${breakLabel}${timeLabel ? `<div style=\"font-size:12px; color:#92400e; margin-top:6px;\">${timeLabel}</div>` : ''}</td>`;
                    }
                    if (current.type === 'general') {
                        const activities = Array.isArray(cell.activities) ? cell.activities : (cell.subject ? [cell.subject] : []);
                        const activityHtml = activities.length ? activities.map(a => `<div style="margin-bottom:4px;">${this.escapeHtml(a)}</div>`).join('') : '';
                        return `<td style="border:1px solid #333; padding:12px; vertical-align:top;">${activityHtml}</td>`;
                    }
                    const subject = cell.subject || (Array.isArray(cell.activities) ? cell.activities[0] : '');
                    const teacher = cell.teacher ? `<div style="margin-top:6px; font-size:13px; color:#475569;">${this.escapeHtml(cell.teacher)}</div>` : '';
                    return `<td style="border:1px solid #333; padding:12px; vertical-align:top;"><div style="font-weight:700;">${this.escapeHtml(subject)}</div>${teacher}</td>`;
                }).join('');
                return `<tr><td style="border:1px solid #333; padding:12px; font-weight:700;">${rowLabel}</td>${cells}</tr>`;
            }).join('');
            const printHtml = `<!DOCTYPE html><html><head><meta charset="utf-8"><title>${title}</title><style>body{margin:0;font-family:Arial,Helvetica,sans-serif;color:#111;background:#fff}table{width:100%;border-collapse:collapse;}thead th{background:#f8fafc;}@media print{button{display:none;}}.print-header{padding:20px;} .print-title{font-size:24px;font-weight:700;margin:0;} .print-subtitle{font-size:14px;color:#475569;margin:8px 0 0 0;} .print-meta{font-size:13px;color:#64748b;margin-top:4px;}</style></head><body><div class="print-header"><div class="print-title">${title}</div>${subtitle ? `<div class="print-subtitle">${subtitle}</div>` : ''}<div class="print-meta">Updated: ${this.escapeHtml(updated)}</div></div><table><thead><tr><th style="border:1px solid #333; padding:10px; background:#f8fafc;">Day / Period</th>${cols}</tr></thead><tbody>${rows}</tbody></table></body></html>`;
            const printWindow = window.open('', '_blank');
            if (!printWindow) {
                alert('Please allow popups for this site to print the timetable.');
                return;
            }
            printWindow.document.open();
            printWindow.document.write(printHtml);
            printWindow.document.close();
            printWindow.focus();
            printWindow.onload = function() {
                printWindow.print();
            };
        },

        handleImportFile(evt) {
            const file = evt.target.files && evt.target.files[0];
            if (!file) return;
            const reader = new FileReader();
            reader.onload = (e) => {
                const txt = e.target.result;
                if (file.name.endsWith('.json')) {
                    try {
                        const obj = JSON.parse(txt);
                        if (Array.isArray(obj.timetables)) {
                            // merge into existing
                            obj.timetables.forEach(t => {
                                t.id = state.nextTimetableId++;
                                state.timetables.unshift(t);
                            });
                            state.currentTimetableId = state.timetables[0].id;
                            saveState();
                            this.renderTimetableList();
                            this.renderTimetableEditor();
                            this.renderTeacherDirectory();
                            alert('Imported timetables from JSON');
                        } else if (obj.gridData) {
                            obj.id = state.nextTimetableId++;
                            state.timetables.unshift(obj);
                            state.currentTimetableId = obj.id;
                            saveState();
                            this.renderTimetableList();
                            this.renderTimetableEditor();
                            this.renderTeacherDirectory();
                            alert('Imported timetable from JSON');
                        } else {
                            alert('JSON file does not contain timetables');
                        }
                    } catch (err) {
                        alert('Invalid JSON file');
                    }
                } else if (file.name.endsWith('.csv')) {
                    // naive CSV import: first row = headers (col labels), first column = row labels
                    const rows = txt.split(/\r?\n/).filter(r=>r.trim().length);
                    if (!rows.length) return alert('CSV empty');
                    const matrix = rows.map(r => r.split(','));
                    const colLabels = matrix[0].slice(1).map(c => c.trim());
                    const grid = [];
                    const rowLabels = [];
                    for (let r = 1; r < matrix.length; r++) {
                        rowLabels.push(matrix[r][0].trim() || `Row ${r}`);
                        const row = [];
                        for (let c = 1; c < matrix[r].length; c++) {
                            const parts = matrix[r][c].split('|');
                            row.push({ subject: parts[0]||'', teacher: parts[1]||'' });
                        }
                        grid.push(row);
                    }
                    const t = {
                        id: state.nextTimetableId++,
                        title: file.name.replace(/\.[^/.]+$/, ''),
                        type: 'imported',
                        orientation: 'landscape',
                        rows: grid.length,
                        cols: grid[0]?.length || 0,
                        rowLabels,
                        colLabels,
                        gridData: grid,
                        mergedRanges: [],
                        createdAt: new Date().toISOString(),
                        updatedAt: new Date().toISOString()
                    };
                    state.timetables.unshift(t);
                    state.currentTimetableId = t.id;
                    saveState();
                    this.renderTimetableList();
                    this.renderTimetableEditor();
                    this.renderTeacherDirectory();
                    alert('CSV imported as timetable');
                } else {
                    alert('Unsupported file type');
                }
            };
            reader.readAsText(file);
            // reset
            evt.target.value = '';
        },

        buildCsv(timetable) {
            const rows = [];
            rows.push(['Day / Period', ...timetable.colLabels]);
            timetable.gridData.forEach((row, r) => {
                const rowCells = [timetable.rowLabels[r] || `Day ${r + 1}`];
                row.forEach(cell => {
                    const parts = [];
                    if (cell.subject) parts.push(cell.subject);
                    if (cell.teacher) parts.push(`Teacher: ${cell.teacher}`);
                    rowCells.push(parts.join(' | '));
                });
                rows.push(rowCells);
            });
            return rows.map(row => row.map(value => `"${String(value || '').replace(/"/g, '""')}"`).join(',')).join('\n');
        }
    };