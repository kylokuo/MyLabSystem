const app = {
    db: { protocols: [], records: [], schedule: [] },
    key: 'lab_sys_v12',
    filter: 'ALL',
    protoFilter: 'ALL',
    statsDate: new Date(),
    scheduleDate: new Date(), // 用于日程大日历

    init: function() {
        console.log("Lab System V12 Initializing...");
        const raw = localStorage.getItem(this.key);
        if (raw) {
            try { this.db = JSON.parse(raw); } 
            catch(e) { console.error("Data Parse Error", e); }
        }

        if (typeof marked !== 'undefined') {
            marked.use({ breaks: true });
        }
        
        this.nav('protocols');
        this.updateDatalist();
        this.setNowToInput('rec-date');
        
        document.addEventListener('keydown', function(e) {
            if ((e.ctrlKey || e.metaKey) && e.key === 's') {
                e.preventDefault();
                app.exportData();
            }
        });
    },

    // --- 新增：响应式侧边栏切换 ---
    toggleSidebar: function() {
        const sidebar = document.querySelector('.sidebar');
        sidebar.classList.toggle('active');
    },

    save: function() {
        localStorage.setItem(this.key, JSON.stringify(this.db));
        this.refreshCurrentView();
        this.updateDatalist();
    },

    refreshCurrentView: function() {
        if(document.getElementById('protocols').style.display === 'block') this.renderProtocols();
        if(document.getElementById('records').style.display === 'block') this.renderRecords();
        if(document.getElementById('schedule').style.display === 'block') this.renderSchedule();
        if(document.getElementById('stats').style.display === 'block') this.updateStats();
    },

    nav: function(id) {
        document.querySelectorAll('.section').forEach(el => el.style.display = 'none');
        document.getElementById(id).style.display = 'block';
        document.querySelectorAll('.nav-btn').forEach(el => el.classList.remove('active'));
        
        const map = { 'protocols':0, 'records':1, 'schedule':2, 'tools':3, 'stats':4 };
        const btns = document.querySelectorAll('.sidebar .nav-btn');
        if(btns[map[id]]) btns[map[id]].classList.add('active');

        // 移动端优化：点击导航后自动关闭侧边栏
        if (window.innerWidth <= 768) {
            document.querySelector('.sidebar').classList.remove('active');
        }

        this.refreshCurrentView();
    },

    // ================= Protocol 逻辑 =================
    saveProtocol: function() {
        const id = document.getElementById('proto-id').value;
        const type = document.getElementById('proto-type').value.trim();
        const title = document.getElementById('proto-title').value;
        const steps = document.getElementById('proto-steps').value;
        const img = document.getElementById('proto-img-base64').value;

        if (!title) return alert('请填写方案名称');

        if (id) {
            const item = this.db.protocols.find(p => p.id === id);
            if (item) {
                item.type = type; item.title = title; item.steps = steps;
                if(img) item.img = img;
            }
        } else {
            this.db.protocols.push({
                id: Date.now().toString(),
                type: type, title: title, steps: steps, img: img,
                created: new Date().toISOString()
            });
        }
        this.clearForm('proto');
        this.save();
    },

    renderProtocols: function() {
        const types = new Set(this.db.protocols.map(p => p.type).filter(x => x));
        const typeList = ['ALL', ...Array.from(types).sort()];
        
        const filterContainer = document.getElementById('proto-filter-container');
        filterContainer.innerHTML = '';
        typeList.forEach(t => {
            const btn = document.createElement('span');
            btn.className = `filter-chip ${this.protoFilter === t ? 'active' : ''}`;
            btn.innerText = t === 'ALL' ? '全部类型' : t;
            btn.onclick = () => { this.protoFilter = t; this.renderProtocols(); };
            filterContainer.appendChild(btn);
        });

        const list = document.getElementById('protocol-list');
        const kw = document.getElementById('proto-search').value.toLowerCase();
        list.innerHTML = '';

        let data = this.db.protocols;
        if (this.protoFilter !== 'ALL') data = data.filter(p => p.type === this.protoFilter);
        if (kw) {
            data = data.filter(p => 
                (p.title || '').toLowerCase().includes(kw) || 
                (p.steps || '').toLowerCase().includes(kw) ||
                (p.type || '').toLowerCase().includes(kw)
            );
        }
        data.sort((a,b) => b.created.localeCompare(a.created));

        if (data.length === 0) {
            list.innerHTML = '<li style="text-align:center;color:#999;padding:20px;">无匹配方案</li>';
            return;
        }

        const highlight = (text) => {
            if(!kw || !text) return text;
            return text.replace(new RegExp(kw, 'gi'), match => `<span class="highlight">${match}</span>`);
        };

        data.forEach(p => {
            const li = document.createElement('li');
            li.className = 'list-item type-protocol';
            
            let contentHtml = p.steps;
            if (typeof marked !== 'undefined' && typeof DOMPurify !== 'undefined') {
                contentHtml = DOMPurify.sanitize(marked.parse(p.steps));
            } else {
                contentHtml = `<pre>${p.steps}</pre>`;
            }

            li.innerHTML = `
                <div style="display:flex; justify-content:space-between; align-items:flex-start;">
                    <div>
                        ${p.type ? `<span class="tag" style="background:#f3e5f5; color:#7b1fa2; border-color:#e1bee7;">🏷️ ${highlight(p.type)}</span>` : ''}
                        <span style="font-weight:bold; font-size:1.1rem; color:var(--primary)">${highlight(p.title)}</span>
                    </div>
                    <div class="item-actions" style="position:static;">
                        <button class="btn-primary" onclick="app.editProtocol('${p.id}')">✏️</button>
                        <button class="btn-danger" onclick="app.delItem('protocols', '${p.id}')">✕</button>
                    </div>
                </div>
                <div class="markdown-body">${contentHtml}</div>
                ${p.img ? `<img src="${p.img}" class="img-preview" onclick="app.showBigImg(this.src)">` : ''}
            `;
            list.appendChild(li);
        });
    },

    editProtocol: function(id) {
        const p = this.db.protocols.find(x => x.id === id);
        if(!p) return;
        document.getElementById('proto-id').value = p.id;
        document.getElementById('proto-type').value = p.type || '';
        document.getElementById('proto-title').value = p.title;
        document.getElementById('proto-steps').value = p.steps;
        
        document.getElementById('proto-summary').innerText = '✏️ 正在编辑 Protocol...';
        document.getElementById('proto-save-btn').innerText = '更新方案';
        document.getElementById('proto-cancel-btn').style.display = 'inline-block';
        document.getElementById('proto-details').setAttribute('open', 'true');
        window.scrollTo(0,0);
    },

    // ================= Record 逻辑 =================
    saveRecord: function() {
        const id = document.getElementById('rec-id').value;
        let dateVal = document.getElementById('rec-date').value;
        if (!dateVal) dateVal = new Date().toISOString(); 

        const proj = document.getElementById('rec-project').value;
        const title = document.getElementById('rec-title').value;
        const desc = document.getElementById('rec-desc').value;
        const res = document.getElementById('rec-result').value;
        const img = document.getElementById('rec-img-base64').value;

        if (!title) return alert('请填写实验标题');

        if (id) {
            const item = this.db.records.find(r => r.id === id);
            if (item) {
                item.date = dateVal;
                item.project = proj; item.title = title;
                item.desc = desc; item.result = res;
                if(img) item.img = img;
            }
        } else {
            this.db.records.push({
                id: Date.now().toString(),
                date: dateVal,
                project: proj, title: title, desc: desc, result: res, img: img
            });
        }
        this.clearForm('rec');
        this.save();
    },

    renderRecords: function() {
        const projs = new Set(this.db.records.map(r => r.project).filter(x=>x));
        const list = ['ALL', ...Array.from(projs).sort()];
        
        const filterContainer = document.getElementById('filter-container');
        filterContainer.innerHTML = '';
        list.forEach(p => {
            const btn = document.createElement('span');
            btn.className = `filter-chip ${this.filter === p ? 'active' : ''}`;
            btn.innerText = p === 'ALL' ? '全部' : p;
            btn.onclick = () => { this.filter = p; this.renderRecords(); };
            filterContainer.appendChild(btn);
        });

        const ul = document.getElementById('record-list');
        ul.innerHTML = '';
        const kw = document.getElementById('rec-search').value.toLowerCase();
        let data = this.db.records;

        if(this.filter !== 'ALL') data = data.filter(r => r.project === this.filter);
        if(kw) {
            data = data.filter(r => 
                (r.title || '').toLowerCase().includes(kw) ||
                (r.desc || '').toLowerCase().includes(kw) ||
                (r.project || '').toLowerCase().includes(kw) ||
                (r.result || '').toLowerCase().includes(kw)
            );
        }
        data.sort((a,b) => new Date(b.date || b.created) - new Date(a.date || a.created));

        if (data.length === 0) {
            ul.innerHTML = '<li style="text-align:center;color:#999;padding:20px;">无匹配记录</li>';
            return;
        }

        const highlight = (text) => {
            if(!kw || !text) return text;
            return text.replace(new RegExp(kw, 'gi'), match => `<span class="highlight">${match}</span>`);
        };

        data.forEach(r => {
            const li = document.createElement('li');
            li.className = 'list-item type-record';
            const displayTime = r.date ? new Date(r.date).toLocaleString('zh-CN', {hour12:false}) : '时间未知';
            
            li.innerHTML = `
                <div style="display:flex; justify-content:space-between; align-items:flex-start;">
                    <div>
                        ${r.project ? `<span class="tag">${highlight(r.project)}</span>` : ''}
                        <span style="color:#999; font-size:0.85rem;">📅 ${displayTime}</span>
                    </div>
                    <div class="item-actions" style="position:static;">
                        <button class="btn-primary" onclick="app.editRecord('${r.id}')">✏️</button>
                        <button class="btn-danger" onclick="app.delItem('records', '${r.id}')">✕</button>
                    </div>
                </div>
                <div style="font-weight:bold; font-size:1.1rem; margin:8px 0;">${highlight(r.title)}</div>
                <div style="margin-bottom:8px; white-space:pre-wrap;">${highlight(r.desc)}</div>
                ${r.result ? `<div style="background:#e8f8f5; color:#006064; padding:5px; border-radius:4px;">➡️ 结果: ${highlight(r.result)}</div>` : ''}
                ${r.img ? `<img src="${r.img}" class="img-preview" onclick="app.showBigImg(this.src)">` : ''}
            `;
            ul.appendChild(li);
        });
    },

    editRecord: function(id) {
        const r = this.db.records.find(x => x.id === id);
        if(!r) return;
        document.getElementById('rec-id').value = r.id;
        if (r.date) {
            const d = new Date(r.date);
            const tzOffset = d.getTimezoneOffset() * 60000;
            const localISOTime = (new Date(d - tzOffset)).toISOString().slice(0, 16);
            document.getElementById('rec-date').value = localISOTime;
        }
        document.getElementById('rec-project').value = r.project || '';
        document.getElementById('rec-title').value = r.title;
        document.getElementById('rec-desc').value = r.desc;
        document.getElementById('rec-result').value = r.result || '';
        
        document.getElementById('rec-summary').innerText = '✏️ 正在编辑记录...';
        document.getElementById('rec-save-btn').innerText = '更新记录';
        document.getElementById('rec-cancel-btn').style.display = 'inline-block';
        document.getElementById('rec-details').setAttribute('open', 'true');
        window.scrollTo(0,0);
    },

    // ================= Schedule 逻辑 (大日历) =================
    changeScheduleMonth: function(offset) {
        this.scheduleDate.setMonth(this.scheduleDate.getMonth() + offset);
        this.renderSchedule();
    },

    addSchedule: function() {
        const t = document.getElementById('sched-task').value;
        const d = document.getElementById('sched-date').value;
        if(t && d) {
            this.db.schedule.push({id: Date.now().toString(), task: t, date: d});
            document.getElementById('sched-task').value = '';
            this.save();
        }
    },

    renderSchedule: function() {
        const year = this.scheduleDate.getFullYear();
        const month = this.scheduleDate.getMonth();
        
        const taskMap = {};
        this.db.schedule.forEach(s => {
            const d = new Date(s.date);
            if(d.getFullYear() === year && d.getMonth() === month) {
                const day = d.getDate();
                if(!taskMap[day]) taskMap[day] = [];
                taskMap[day].push(s);
            }
        });

        const firstDayObj = new Date(year, month, 1);
        const daysInMonth = new Date(year, month + 1, 0).getDate();
        let startDayOfWeek = firstDayObj.getDay(); 
        const monthNames = ["1月", "2月", "3月", "4月", "5月", "6月", "7月", "8月", "9月", "10月", "11月", "12月"];

        let html = `
            <div class="sched-wrapper">
                <div class="sched-header">
                    <button class="cal-btn" onclick="app.changeScheduleMonth(-1)">◀ 上月</button>
                    <span>${year}年 ${monthNames[month]}</span>
                    <button class="cal-btn" onclick="app.changeScheduleMonth(1)">下月 ▶</button>
                </div>
                <div class="sched-weekdays">
                    <span>日</span><span>一</span><span>二</span><span>三</span><span>四</span><span>五</span><span>六</span>
                </div>
                <div class="sched-grid">
        `;

        for(let i=0; i<startDayOfWeek; i++) {
            html += `<div class="sched-cell other-month"></div>`;
        }

        const today = new Date();
        const isCurrentMonth = (today.getFullYear() === year && today.getMonth() === month);

        for(let d=1; d<=daysInMonth; d++) {
            const isToday = (isCurrentMonth && d === today.getDate());
            const dayTasks = taskMap[d] || [];
            
            let tasksHtml = '';
            dayTasks.sort((a,b) => a.date.localeCompare(b.date));
            dayTasks.forEach(t => {
                const taskTime = new Date(t.date);
                const isOverdue = taskTime < today && !isToday; 
                const timeStr = taskTime.toLocaleTimeString('zh-CN', {hour:'2-digit', minute:'2-digit'});
                tasksHtml += `
                    <span class="task-chip ${isOverdue?'overdue':''}" 
                          onclick="event.stopPropagation(); app.delItem('schedule', '${t.id}')"
                          title="${timeStr} ${t.task} (点击删除)">
                        ${timeStr} ${t.task}
                    </span>
                `;
            });

            html += `
                <div class="sched-cell ${isToday ? 'today' : ''}">
                    <span class="sched-day-num">${d}</span>
                    ${tasksHtml}
                </div>
            `;
        }
        
        const totalSlots = startDayOfWeek + daysInMonth;
        const nextMonthPadding = 7 - (totalSlots % 7);
        if(nextMonthPadding < 7) {
            for(let i=0; i<nextMonthPadding; i++) {
                html += `<div class="sched-cell other-month"></div>`;
            }
        }

        html += `</div></div>`;
        document.getElementById('sched-calendar-area').innerHTML = html;
    },

    // ================= Stats (热图) =================
    changeStatsMonth: function(offset) {
        this.statsDate.setMonth(this.statsDate.getMonth() + offset);
        this.updateStats();
    },
    updateStats: function() {
        const year = this.statsDate.getFullYear();
        const month = this.statsDate.getMonth(); 
        const counts = {}; 
        this.db.records.forEach(r => {
            const d = new Date(r.date || r.created);
            if (d.getFullYear() === year && d.getMonth() === month) {
                const day = d.getDate();
                counts[day] = (counts[day] || 0) + 1;
            }
        });
        const firstDayObj = new Date(year, month, 1);
        const daysInMonth = new Date(year, month + 1, 0).getDate();
        const startDayOfWeek = firstDayObj.getDay(); 
        const monthNames = ["1月", "2月", "3月", "4月", "5月", "6月", "7月", "8月", "9月", "10月", "11月", "12月"];
        
        let html = `
            <div class="calendar-wrapper">
                <div class="cal-header">
                    <button class="cal-btn" onclick="app.changeStatsMonth(-1)">◀</button>
                    <span>${year}年 ${monthNames[month]}</span>
                    <button class="cal-btn" onclick="app.changeStatsMonth(1)">▶</button>
                </div>
                <div class="cal-weekdays">
                    <span>日</span><span>一</span><span>二</span><span>三</span><span>四</span><span>五</span><span>六</span>
                </div>
                <div class="cal-grid">
        `;
        for (let i = 0; i < startDayOfWeek; i++) {
            html += `<div class="day-cell level-0" style="background:transparent; cursor:default;"></div>`;
        }
        const today = new Date();
        const isCurrentMonth = today.getFullYear() === year && today.getMonth() === month;
        for (let d = 1; d <= daysInMonth; d++) {
            const count = counts[d] || 0;
            let levelClass = 'level-0';
            if (count >= 1) levelClass = 'level-1';
            if (count >= 2) levelClass = 'level-2';
            if (count >= 4) levelClass = 'level-3';
            if (count >= 6) levelClass = 'level-4';
            const todayClass = (isCurrentMonth && d === today.getDate()) ? 'today' : '';
            html += `<div class="day-cell ${levelClass} ${todayClass}" data-tip="${d}日: ${count}次实验"><span class="day-num">${d}</span></div>`;
        }
        html += `</div></div>`;
        document.getElementById('chart-area').innerHTML = html;
    },

    // ================= Utils =================
    calcMass: function() {
        const m = parseFloat(document.getElementById('mw').value);
        const c = parseFloat(document.getElementById('conc').value);
        const v = parseFloat(document.getElementById('vol').value);
        if(m&&c&&v) document.getElementById('res-mass').innerText = ((c*v*m)/1000000).toFixed(4) + ' g';
    },
    calcDilute: function() {
        const c1 = parseFloat(document.getElementById('c1').value);
        const c2 = parseFloat(document.getElementById('c2').value);
        const v2 = parseFloat(document.getElementById('v2').value);
        if(c1&&c2&&v2) document.getElementById('res-vol').innerText = ((c2*v2)/c1).toFixed(3);
    },
    delItem: function(type, id) {
        if(confirm('确定要删除吗？数据不可恢复。')) {
            this.db[type] = this.db[type].filter(x => x.id !== id);
            this.save();
        }
    },
    clearForm: function(type) {
        if (type === 'proto') {
            document.getElementById('proto-id').value = '';
            document.getElementById('proto-type').value = ''; 
            document.getElementById('proto-title').value = '';
            document.getElementById('proto-steps').value = '';
            document.getElementById('proto-img-input').value = '';
            document.getElementById('proto-img-base64').value = '';
            document.getElementById('proto-img-preview').style.display = 'none';
            document.getElementById('proto-summary').innerText = '➕ 新建 / 编辑方案';
            document.getElementById('proto-save-btn').innerText = '保存方案';
            document.getElementById('proto-cancel-btn').style.display = 'none';
            document.getElementById('proto-details').removeAttribute('open');
        } else {
            document.getElementById('rec-id').value = '';
            this.setNowToInput('rec-date');
            document.getElementById('rec-title').value = '';
            document.getElementById('rec-desc').value = '';
            document.getElementById('rec-result').value = '';
            document.getElementById('rec-img-input').value = '';
            document.getElementById('rec-img-base64').value = '';
            document.getElementById('rec-img-preview').style.display = 'none';
            document.getElementById('rec-summary').innerText = '✏️ 实验记录';
            document.getElementById('rec-save-btn').innerText = '提交记录';
            document.getElementById('rec-cancel-btn').style.display = 'none';
        }
    },
    cancelEdit: function(type) { this.clearForm(type); },
    setNowToInput: function(id) {
        const now = new Date();
        const tzOffset = now.getTimezoneOffset() * 60000;
        const localISOTime = (new Date(now - tzOffset)).toISOString().slice(0, 16);
        document.getElementById(id).value = localISOTime;
    },

    // --- 改进版：带前端压缩的图片处理逻辑 ---
    handleImage: function(input, previewId, hiddenId) {
        const file = input.files[0];
        if (!file) return;

        const reader = new FileReader();
        reader.readAsDataURL(file);
        reader.onload = (e) => {
            const img = new Image();
            img.src = e.target.result;
            img.onload = () => {
                const canvas = document.createElement('canvas');
                const ctx = canvas.getContext('2d');
                
                // 设置压缩参数：最大宽度 1000px，高度按比例缩放
                const maxWidth = 1000;
                let width = img.width;
                let height = img.height;

                if (width > maxWidth) {
                    height = (maxWidth / width) * height;
                    width = maxWidth;
                }

                canvas.width = width;
                canvas.height = height;
                ctx.drawImage(img, 0, 0, width, height);

                // 以 0.7 的质量压缩为 JPEG 格式
                // 手机拍照 5-10MB 的照片通常会降至 100-200KB 左右
                const compressedDataUrl = canvas.toDataURL('image/jpeg', 0.7);
                
                document.getElementById(hiddenId).value = compressedDataUrl;
                const p = document.getElementById(previewId);
                p.src = compressedDataUrl; 
                p.style.display = 'block';
            }
        }
    },

    showBigImg: function(src) {
        const w = window.open("");
        w.document.write(`<img src="${src}" style="max-width:100%">`);
    },
    updateDatalist: function() {
        const projDl = document.getElementById('proj-list');
        projDl.innerHTML = '';
        const projs = new Set(this.db.records.map(r => r.project).filter(x=>x));
        projs.forEach(p => {
            const opt = document.createElement('option'); opt.value = p; projDl.appendChild(opt);
        });

        const protoDl = document.getElementById('proto-type-list');
        protoDl.innerHTML = '';
        const types = new Set(this.db.protocols.map(p => p.type).filter(x=>x));
        types.forEach(t => {
            const opt = document.createElement('option'); opt.value = t; protoDl.appendChild(opt);
        });
    },
    exportData: function() {
        const dataStr = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify(this.db));
        const downloadAnchorNode = document.createElement('a');
        downloadAnchorNode.setAttribute("href", dataStr);
        downloadAnchorNode.setAttribute("download", "LabData_" + new Date().toISOString().slice(0,10) + ".json");
        document.body.appendChild(downloadAnchorNode);
        downloadAnchorNode.click();
        downloadAnchorNode.remove();
        alert('数据文件已下载 (建议定期保存)');
    },
    importData: function(input) {
        const r = new FileReader();
        r.onload = e => {
            try { this.db = JSON.parse(e.target.result); this.save(); alert('数据恢复成功！'); }
            catch(err) { alert('文件格式错误'); }
        };
        if(input.files[0]) r.readAsText(input.files[0]);
    },
    timer: {
        ref: null, sec: 0,
        toggle: function() {
            if(this.ref) { clearInterval(this.ref); this.ref=null; document.getElementById('timer-btn').innerText='开始'; }
            else {
                const inp = parseInt(document.getElementById('timer-input').value);
                if(this.sec === 0) this.sec = inp * 60;
                this.ref = setInterval(() => {
                    this.sec--;
                    const h=Math.floor(this.sec/3600), m=Math.floor((this.sec%3600)/60), s=this.sec%60;
                    document.getElementById('timer-display').innerText = `${h<10?'0'+h:h}:${m<10?'0'+m:m}:${s<10?'0'+s:s}`;
                    if(this.sec<=0) { clearInterval(this.ref); this.ref=null; alert('时间到！'); }
                }, 1000);
                document.getElementById('timer-btn').innerText='暂停';
            }
        }
    }
};

window.app = app;
app.init();