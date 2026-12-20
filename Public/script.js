document.addEventListener('DOMContentLoaded', () => {
    const validateRealName = window.NameValidator.validateRealName;
    const isFileProtocol = window.location.protocol === 'file:';
    // DOM Elements
    const coverUpload = document.getElementById('cover-upload');
    const coverDisplay = document.getElementById('cover-display');
    const avatarUpload = document.getElementById('avatar-upload');
    const avatarImg = document.getElementById('avatar-img');
    const avatarPlaceholder = document.getElementById('avatar-display');
    const nameEl = document.querySelector('.name');
    const bioEl = document.querySelector('.bio');

    const questionBox = document.getElementById('question-box');
    const questionCategoryEl = document.getElementById('question-category');
    const questionTextEl = document.getElementById('question-text');
    const prevQuestionBtn = document.getElementById('prev-question-btn');
    const nextQuestionBtn = document.getElementById('next-question-btn');

    const senderNameInput = document.getElementById('sender-name-input');
    const nameStatusIcon = document.getElementById('name-status-icon');
    const nameErrorEl = document.getElementById('name-error');

    const messageInput = document.getElementById('message-input');
    const charCounter = document.getElementById('char-counter');
    const sendBtn = document.getElementById('send-btn');

    const adminSummary = document.getElementById('admin-summary');
    const statTotal = document.getElementById('stat-total');
    const statSenders = document.getElementById('stat-senders');
    const adminSearch = document.getElementById('admin-search');
    const postsFeed = document.getElementById('posts-feed');
    const adminTrigger = document.getElementById('admin-trigger');

    const MAX_SKIPS = 3;
    const STORAGE_KEYS = {
        adminPassword: 'saraha2027_adminPassword',
        order: 'saraha2027_questionOrder',
        index: 'saraha2027_questionIndex',
        roundHistory: 'saraha2027_roundHistory',
        roundCursor: 'saraha2027_roundCursor',
        savedName: 'saraha2027_senderName'
    };

    const questions = Array.isArray(window.SARAHA_QUESTIONS) ? window.SARAHA_QUESTIONS : [];
    let questionOrder = [];
    let currentOrderPos = 0;
    let roundHistory = [];
    let roundCursor = 0;
    let currentQuestion = null;

    let adminPassword = localStorage.getItem(STORAGE_KEYS.adminPassword) || null;
    let isAdminMode = false;
    let adminClickCount = 0;
    let adminClickTimer = null;
    let cachedMessages = [];
    let isSending = false;

    // --- Initialize ---
    initQuestions();
    restoreSavedName();
    checkAdminStatus();
    fetchProfile();
    fetchMessages();

    // --- Smart Non-Repeating Shuffled Question Deck ---
    function shuffleIndices(length) {
        const arr = Array.from({ length }, (_, i) => i);
        for (let i = arr.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [arr[i], arr[j]] = [arr[j], arr[i]];
        }
        return arr;
    }

    function initQuestions() {
        if (questions.length === 0) {
            questionTextEl.textContent = 'اكتب اللي جواك بصراحة...';
            return;
        }

        try {
            const savedOrder = JSON.parse(localStorage.getItem(STORAGE_KEYS.order) || 'null');
            const savedIdx = parseInt(localStorage.getItem(STORAGE_KEYS.index) || '0', 10);

            if (Array.isArray(savedOrder) && savedOrder.length === questions.length) {
                questionOrder = savedOrder;
                currentOrderPos = Number.isInteger(savedIdx) && savedIdx >= 0 && savedIdx < questions.length ? savedIdx : 0;
            } else {
                questionOrder = shuffleIndices(questions.length);
                currentOrderPos = 0;
            }

            const savedHistory = JSON.parse(localStorage.getItem(STORAGE_KEYS.roundHistory) || 'null');
            const savedCursor = parseInt(localStorage.getItem(STORAGE_KEYS.roundCursor) || '0', 10);
            const validHistory = Array.isArray(savedHistory)
                && savedHistory.length >= 1
                && savedHistory.length <= MAX_SKIPS + 1
                && savedHistory.every(i => Number.isInteger(i) && i >= 0 && i < questions.length);

            if (validHistory) {
                roundHistory = savedHistory;
                roundCursor = Number.isInteger(savedCursor) && savedCursor >= 0 && savedCursor < roundHistory.length
                    ? savedCursor
                    : roundHistory.length - 1;
            } else {
                roundHistory = [questionOrder[currentOrderPos]];
                roundCursor = 0;
            }
        } catch {
            questionOrder = shuffleIndices(questions.length);
            currentOrderPos = 0;
            roundHistory = [questionOrder[0]];
            roundCursor = 0;
        }

        persistQuestionState();
        renderQuestion(false);
    }

    function getSkipsUsed() {
        return Math.max(0, Math.min(MAX_SKIPS, roundHistory.length - 1));
    }

    function advanceDeckIndex() {
        if (currentOrderPos + 1 >= questionOrder.length) {
            const lastIdx = questionOrder[currentOrderPos];
            questionOrder = shuffleIndices(questions.length);
            if (questions.length > 1 && questionOrder[0] === lastIdx) {
                [questionOrder[0], questionOrder[1]] = [questionOrder[1], questionOrder[0]];
            }
            currentOrderPos = 0;
            showNotification('شفت كل الأسئلة! تم خلطها من جديد 🔄');
        } else {
            currentOrderPos++;
        }
        return questionOrder[currentOrderPos];
    }

    function startFreshQuestionRound() {
        if (questions.length === 0) return;
        const nextIdx = advanceDeckIndex();
        roundHistory = [nextIdx];
        roundCursor = 0;
        persistQuestionState();
        renderQuestion(true);
    }

    function persistQuestionState() {
        try {
            localStorage.setItem(STORAGE_KEYS.order, JSON.stringify(questionOrder));
            localStorage.setItem(STORAGE_KEYS.index, String(currentOrderPos));
            localStorage.setItem(STORAGE_KEYS.roundHistory, JSON.stringify(roundHistory));
            localStorage.setItem(STORAGE_KEYS.roundCursor, String(roundCursor));
        } catch {
            // Ignore storage errors (e.g. private browsing)
        }
    }

    function updateQuestionButtons() {
        prevQuestionBtn.disabled = roundCursor <= 0;
        const atLimit = roundCursor >= roundHistory.length - 1 && getSkipsUsed() >= MAX_SKIPS;
        nextQuestionBtn.classList.toggle('limit-reached', atLimit);
        nextQuestionBtn.setAttribute('aria-disabled', atLimit ? 'true' : 'false');
    }

    function renderQuestion(animate = true) {
        if (questions.length === 0 || roundHistory.length === 0) return;
        const q = questions[roundHistory[roundCursor]];
        currentQuestion = q;

        const apply = () => {
            questionCategoryEl.textContent = `${q.icon} ${q.category}`;
            questionTextEl.textContent = q.text;
            updateQuestionButtons();
        };

        if (animate) {
            questionBox.classList.add('switching');
            setTimeout(() => {
                apply();
                questionBox.classList.remove('switching');
            }, 180);
        } else {
            apply();
        }
    }

    function showNextQuestion() {
        if (questions.length === 0) return;

        // If user stepped back to a question they already saw in this round, move forward freely
        if (roundCursor < roundHistory.length - 1) {
            roundCursor++;
            persistQuestionState();
            renderQuestion(true);
            return;
        }

        // Enforce 3-skip limit for unlocking new questions
        if (getSkipsUsed() >= MAX_SKIPS) {
            showNotification('وصلت للحد الأقصى لتغيير السؤال (3 مرات). اختار من الأسئلة اللي ظهرتلك وجاوب بصراحة 🤍', true);
            return;
        }

        const nextIdx = advanceDeckIndex();
        roundHistory.push(nextIdx);
        roundCursor = roundHistory.length - 1;
        persistQuestionState();
        renderQuestion(true);

        if (getSkipsUsed() === MAX_SKIPS) {
            showNotification('دي آخر محاولة لتغيير السؤال — تقدر ترجع لأي سؤال قبله بـ «السابق»');
        }
    }

    function showPrevQuestion() {
        if (roundCursor <= 0) return;
        roundCursor--;
        persistQuestionState();
        renderQuestion(true);
    }

    nextQuestionBtn.addEventListener('click', showNextQuestion);
    prevQuestionBtn.addEventListener('click', showPrevQuestion);

    // --- Real-Name Validation UI ---
    function restoreSavedName() {
        try {
            const saved = localStorage.getItem(STORAGE_KEYS.savedName);
            if (saved) {
                senderNameInput.value = saved;
                const check = validateRealName(saved);
                if (check.valid) {
                    applyNameValidationUI(check, false);
                }
            }
        } catch {
            // Ignore storage errors
        }
    }

    function applyNameValidationUI(result, shouldShake = false) {
        if (result.valid) {
            senderNameInput.classList.remove('invalid', 'shake');
            senderNameInput.classList.add('valid');
            nameStatusIcon.textContent = '✅';
            nameErrorEl.textContent = '';
            nameErrorEl.classList.remove('visible');
        } else {
            senderNameInput.classList.remove('valid');
            senderNameInput.classList.add('invalid');
            nameStatusIcon.textContent = '⚠️';
            nameErrorEl.textContent = result.reason;
            nameErrorEl.classList.add('visible');
            if (shouldShake) {
                senderNameInput.classList.remove('shake');
                void senderNameInput.offsetWidth;
                senderNameInput.classList.add('shake');
            }
        }
    }

    function clearNameValidationUI() {
        senderNameInput.classList.remove('valid', 'invalid', 'shake');
        nameStatusIcon.textContent = '';
        nameErrorEl.textContent = '';
        nameErrorEl.classList.remove('visible');
    }

    senderNameInput.addEventListener('input', () => {
        const val = senderNameInput.value;
        if (!val.trim()) {
            clearNameValidationUI();
            return;
        }
        const result = validateRealName(val);
        if (result.valid) {
            applyNameValidationUI(result, false);
        } else {
            // Don't nag aggressively before they finish a second word unless it's clearly bad (digits/symbols/blocked word)
            const hasTwoWords = val.trim().split(/\s+/).length >= 2;
            const hasHardError = /[0-9\u0660-\u0669\u06F0-\u06F9]|[^\u0621-\u064A\u064B-\u065F\u0670\u0640a-zA-Z\s']/.test(val);
            if (hasTwoWords || hasHardError) {
                applyNameValidationUI(result, false);
            } else {
                clearNameValidationUI();
            }
        }
    });

    senderNameInput.addEventListener('blur', () => {
        if (!senderNameInput.value.trim()) {
            clearNameValidationUI();
            return;
        }
        const result = validateRealName(senderNameInput.value);
        applyNameValidationUI(result, false);
    });

    // Character counter
    messageInput.addEventListener('input', () => {
        charCounter.textContent = `${messageInput.value.length} / 5000`;
    });

    // --- Admin Auth & UI ---
    async function checkAdminStatus() {
        if (isFileProtocol || !adminPassword) {
            setAdminUI(false);
            return;
        }

        try {
            const response = await fetch('/api/verify-admin', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ password: adminPassword })
            });

            if (response.ok) {
                setAdminUI(true);
            } else {
                localStorage.removeItem(STORAGE_KEYS.adminPassword);
                adminPassword = null;
                setAdminUI(false);
            }
        } catch {
            setAdminUI(false);
        }
    }

    function setAdminUI(isAdmin) {
        isAdminMode = isAdmin;
        document.body.classList.toggle('is-admin', isAdmin);

        nameEl.setAttribute('contenteditable', isAdmin ? 'true' : 'false');
        bioEl.setAttribute('contenteditable', isAdmin ? 'true' : 'false');

        adminSummary.style.display = isAdmin ? 'flex' : 'none';

        document.querySelectorAll('.post-actions').forEach(el => {
            el.style.display = isAdmin ? 'flex' : 'none';
        });
    }

    adminTrigger.addEventListener('click', async () => {
        if (isAdminMode) {
            adminPassword = null;
            isAdminMode = false;
            localStorage.removeItem(STORAGE_KEYS.adminPassword);
            setAdminUI(false);
            cachedMessages = [];
            postsFeed.innerHTML = '';
            showNotification('تم تسجيل الخروج من وضع الأدمن');
        } else {
            adminClickCount++;
            if (adminClickTimer) clearTimeout(adminClickTimer);
            adminClickTimer = setTimeout(() => {
                adminClickCount = 0;
            }, 2000);

            if (adminClickCount >= 5) {
                adminClickCount = 0;
                if (isFileProtocol) {
                    showNotification('وضع الأدمن بيحتاج تشغيل السيرفر (npm start) أو رابط Vercel.', true);
                    return;
                }
                const pass = prompt('Enter Admin Password:');
                if (!pass) return;

                try {
                    const response = await fetch('/api/verify-admin', {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({ password: pass })
                    });

                    if (response.ok) {
                        adminPassword = pass;
                        localStorage.setItem(STORAGE_KEYS.adminPassword, pass);
                        setAdminUI(true);
                        showNotification('تم تفعيل وضع الأدمن! 🔓');
                        fetchMessages();
                    } else {
                        showNotification('كلمة المرور غير صحيحة', true);
                    }
                } catch {
                    showNotification('حصلت مشكلة في الاتصال بالخادم', true);
                }
            }
        }
    });

    // --- Profile ---
    async function fetchProfile() {
        if (isFileProtocol) return;
        try {
            const response = await fetch('/api/get-profile');
            if (!response.ok) return;
            const data = await response.json();
            if (data.name) nameEl.innerText = data.name;
            if (data.bio) bioEl.innerText = data.bio;
            if (data.cover) coverDisplay.style.backgroundImage = `url('${data.cover}')`;
            if (data.avatar) {
                avatarImg.src = data.avatar;
                avatarImg.style.display = 'block';
                avatarPlaceholder.style.display = 'none';
            }
        } catch (error) {
            console.error('Error fetching profile:', error);
        }
    }

    async function updateProfile(fields) {
        if (!isAdminMode || !adminPassword) return;
        try {
            await fetch('/api/update-profile', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'x-admin-password': adminPassword
                },
                body: JSON.stringify(fields)
            });
        } catch (error) {
            console.error('Error updating profile:', error);
        }
    }

    [nameEl, bioEl].forEach(el => {
        el.addEventListener('blur', () => {
            if (!isAdminMode) return;
            updateProfile({
                name: nameEl.innerText.trim(),
                bio: bioEl.innerText.trim()
            });
        });
    });

    coverUpload.addEventListener('change', async (e) => {
        if (!isAdminMode) return;
        const file = e.target.files[0];
        if (file) {
            if (file.size > 2 * 1024 * 1024) {
                showNotification('الصورة كبيرة جداً. خليها أقل من 2MB.', true);
                return;
            }
            const base64 = await toBase64(file);
            coverDisplay.style.backgroundImage = `url('${base64}')`;
            updateProfile({ cover: base64 });
        }
    });

    avatarUpload.addEventListener('change', async (e) => {
        if (!isAdminMode) return;
        const file = e.target.files[0];
        if (file) {
            if (file.size > 2 * 1024 * 1024) {
                showNotification('الصورة كبيرة جداً. خليها أقل من 2MB.', true);
                return;
            }
            const base64 = await toBase64(file);
            avatarImg.src = base64;
            avatarImg.style.display = 'block';
            avatarPlaceholder.style.display = 'none';
            updateProfile({ avatar: base64 });
        }
    });

    // --- Messages ---
    async function fetchMessages(shouldScroll = false) {
        if (isFileProtocol || !adminPassword) {
            postsFeed.innerHTML = '';
            return;
        }
        try {
            const response = await fetch('/api/get-messages', {
                headers: { 'x-admin-password': adminPassword }
            });
            const messages = await response.json();
            cachedMessages = Array.isArray(messages) ? messages : [];
            renderAdminFeed();

            if (shouldScroll && isAdminMode) {
                window.scrollTo({ top: document.body.scrollHeight, behavior: 'smooth' });
            }
        } catch (error) {
            console.error('Error fetching messages:', error);
        }
    }

    function renderAdminFeed() {
        postsFeed.innerHTML = '';
        if (!isAdminMode) return;

        const textMsgs = cachedMessages.filter(m => m.type !== 'audio');
        const uniqueSenders = new Set(
            textMsgs
                .map(m => (m.sender_name || '').trim().toLowerCase())
                .filter(Boolean)
        );
        statTotal.textContent = String(textMsgs.length);
        statSenders.textContent = String(uniqueSenders.size);

        const query = (adminSearch.value || '').trim().toLowerCase();
        const filtered = query
            ? textMsgs.filter(m =>
                (m.sender_name || '').toLowerCase().includes(query) ||
                (m.question || '').toLowerCase().includes(query) ||
                (m.question_category || '').toLowerCase().includes(query) ||
                (m.content || '').toLowerCase().includes(query)
            )
            : textMsgs;

        if (filtered.length === 0) {
            const emptyMsg = query
                ? 'مفيش رسائل مطابقة للبحث ده.'
                : 'لسه مفيش إجابات وصلت.';
            postsFeed.innerHTML = `<p style="text-align: center; color: var(--text-secondary); padding: 20px;">${emptyMsg}</p>`;
            return;
        }

        filtered.forEach(msg => displayPost(msg));
    }

    adminSearch.addEventListener('input', renderAdminFeed);

    sendBtn.addEventListener('click', handleSend);

    messageInput.addEventListener('keydown', (e) => {
        const isMobile = window.matchMedia('(max-width: 768px)').matches;
        if (e.key === 'Enter' && !e.shiftKey && !isMobile) {
            e.preventDefault();
            handleSend();
        }
    });

    async function handleSend() {
        if (isSending) return;

        // 1. Validate real name
        const nameCheck = validateRealName(senderNameInput.value);
        if (!nameCheck.valid) {
            applyNameValidationUI(nameCheck, true);
            senderNameInput.focus();
            showNotification(nameCheck.reason, true);
            return;
        }
        applyNameValidationUI(nameCheck, false);

        // 2. Validate answer content
        const text = messageInput.value.trim();
        if (!text) {
            messageInput.classList.remove('shake');
            void messageInput.offsetWidth;
            messageInput.classList.add('shake');
            messageInput.focus();
            showNotification('اكتب إجابتك بصراحة الأول قبل ما تبعت 🤍', true);
            return;
        }

        if (isFileProtocol) {
            showNotification('عشان تبعت الرسالة لقاعدة البيانات، افتح الموقع عن طريق السيرفر (npm start) أو رابط Vercel.', true);
            return;
        }

        isSending = true;
        const originalBtnText = sendBtn.textContent;
        sendBtn.disabled = true;
        sendBtn.textContent = 'جاري الإرسال...';

        try {
            const response = await fetch('/api/create-message', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'x-admin-password': adminPassword || ''
                },
                body: JSON.stringify({
                    content: text,
                    sender_name: nameCheck.normalizedName,
                    question: currentQuestion ? currentQuestion.text : '',
                    question_category: currentQuestion ? currentQuestion.category : '',
                    skip_count: getSkipsUsed(),
                    type: 'text'
                })
            });

            const data = await response.json().catch(() => ({}));

            if (!response.ok) {
                if (data.field === 'sender_name') {
                    applyNameValidationUI({ valid: false, reason: data.error || 'الاسم مش حقيقي.' }, true);
                    senderNameInput.focus();
                }
                showNotification(data.error || 'حصلت مشكلة أثناء الإرسال، جرب تاني.', true);
                return;
            }

            // Remember validated real name for answering more questions smoothly
            try {
                localStorage.setItem(STORAGE_KEYS.savedName, nameCheck.normalizedName);
            } catch {
                // Ignore storage errors
            }

            senderNameInput.value = nameCheck.normalizedName;
            messageInput.value = '';
            charCounter.textContent = '0 / 5000';

            showNotification('تم إرسال صراحتك بنجاح! شكراً من القلب 🤍');

            // Move to a fresh honest question automatically and reset skip allowance for the next answer
            startFreshQuestionRound();

            if (isAdminMode) {
                fetchMessages(true);
            }
        } catch (error) {
            console.error('Error saving message:', error);
            showNotification('حصلت مشكلة في الاتصال بالخادم، جرب تاني.', true);
        } finally {
            isSending = false;
            sendBtn.disabled = false;
            sendBtn.textContent = originalBtnText;
        }
    }

    function showNotification(text, isError = false) {
        const container = document.getElementById('notification-container');
        const note = document.createElement('div');
        note.className = isError ? 'notification error' : 'notification';
        const icon = isError ? '⚠️' : '✅';
        note.innerHTML = `<span>${icon}</span><span>${escapeHtml(text)}</span>`;
        container.appendChild(note);

        setTimeout(() => {
            note.classList.add('fade-out');
            setTimeout(() => note.remove(), 450);
        }, 3500);
    }

    async function updateMessage(id, content) {
        try {
            const response = await fetch('/api/update-message', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'x-admin-password': adminPassword
                },
                body: JSON.stringify({ id, content })
            });
            if (response.ok) {
                fetchMessages();
            } else {
                const err = await response.json().catch(() => ({}));
                showNotification('فشل التعديل: ' + (err.error || 'خطأ غير معروف'), true);
            }
        } catch (error) {
            console.error('Error updating message:', error);
            showNotification('حصلت مشكلة في الاتصال بالخادم.', true);
        }
    }

    async function deleteMessage(id) {
        if (!confirm('متأكد إنك عايز تمسح الرسالة دي؟')) return;
        try {
            const response = await fetch('/api/delete-message', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'x-admin-password': adminPassword
                },
                body: JSON.stringify({ id })
            });
            if (response.ok) {
                showNotification('تم حذف الرسالة');
                fetchMessages();
            }
        } catch (error) {
            console.error('Error deleting message:', error);
        }
    }

    function createDeleteBtn(id) {
        const btn = document.createElement('button');
        btn.className = 'action-btn delete-btn';
        btn.innerHTML = '🗑️';
        btn.title = 'Delete';
        btn.onclick = () => deleteMessage(id);
        return btn;
    }

    function createEditBtn(postDiv, id) {
        const btn = document.createElement('button');
        btn.className = 'action-btn msg-edit-btn';
        btn.innerHTML = '✏️';
        btn.title = 'Edit';
        btn.onclick = () => {
            const textP = postDiv.querySelector('.post-text');
            const originalContent = textP.textContent;

            postDiv.classList.add('editing');
            textP.setAttribute('contenteditable', 'true');
            textP.focus();

            const range = document.createRange();
            const sel = window.getSelection();
            range.selectNodeContents(textP);
            range.collapse(false);
            sel.removeAllRanges();
            sel.addRange(range);

            const actions = postDiv.querySelector('.post-actions');
            actions.style.display = 'none';

            const editActions = document.createElement('div');
            editActions.className = 'edit-actions';

            const saveBtn = document.createElement('button');
            saveBtn.textContent = 'حفظ';
            saveBtn.className = 'save-btn';

            const cancelBtn = document.createElement('button');
            cancelBtn.textContent = 'إلغاء';
            cancelBtn.className = 'cancel-btn';

            const cancelEdit = () => {
                postDiv.classList.remove('editing');
                textP.removeAttribute('contenteditable');
                textP.textContent = originalContent;
                actions.style.display = 'flex';
                if (editActions.parentNode) editActions.remove();
            };

            const handleSave = async () => {
                const newContent = textP.innerText.trim();
                if (newContent && newContent !== originalContent.trim()) {
                    await updateMessage(id, newContent);
                } else {
                    cancelEdit();
                }
            };

            saveBtn.onclick = handleSave;
            cancelBtn.onclick = cancelEdit;

            editActions.appendChild(saveBtn);
            editActions.appendChild(cancelBtn);
            postDiv.appendChild(editActions);

            textP.addEventListener('keydown', (e) => {
                const isMobile = window.matchMedia('(max-width: 768px)').matches;
                if (e.key === 'Enter' && !e.shiftKey && !isMobile) {
                    e.preventDefault();
                    handleSave();
                }
                if (e.key === 'Escape') {
                    cancelEdit();
                }
            });
        };
        return btn;
    }

    function displayPost(msg) {
        const postDiv = document.createElement('div');
        postDiv.className = 'post-card';
        const date = new Date(msg.created_at);
        const timeString = date.toLocaleDateString('ar-EG') + ' • ' + date.toLocaleTimeString('ar-EG', { hour: '2-digit', minute: '2-digit', hour12: true });

        const skipCount = Math.max(0, Math.min(3, Number(msg.skip_count) || 0));
        const skipClass = skipCount === 0 ? 'skip-0' : (skipCount >= MAX_SKIPS ? 'skip-max' : 'skip-mid');
        const skipBadgeHtml = `<span class="post-skip-badge ${skipClass}" title="عدد مرات الضغط على سؤال تاني">🔄 بدّل: ${skipCount} / ${MAX_SKIPS}</span>`;

        const headerHtml = `<div class="post-header">
                ${msg.sender_name ? `<span class="sender-badge">👤 ${escapeHtml(msg.sender_name)}</span>` : '<span></span>'}
                <div class="post-badges">
                    ${skipBadgeHtml}
                    ${msg.question_category ? `<span class="post-category-badge">${escapeHtml(msg.question_category)}</span>` : ''}
                </div>
           </div>`;

        const questionHtml = msg.question
            ? `<div class="post-question">❓ ${escapeHtml(msg.question)}</div>`
            : '';

        postDiv.innerHTML = `
            ${headerHtml}
            ${questionHtml}
            <p class="post-text">${linkify(escapeHtml(msg.content || ''))}</p>
            <div class="post-meta">
                <span class="post-date">${timeString}</span>
                <div class="post-actions" style="display: ${isAdminMode ? 'flex' : 'none'}"></div>
            </div>
        `;

        const actionsDiv = postDiv.querySelector('.post-actions');
        actionsDiv.appendChild(createEditBtn(postDiv, msg.id));
        actionsDiv.appendChild(createDeleteBtn(msg.id));

        postsFeed.appendChild(postDiv);
    }

    function toBase64(file) {
        return new Promise((resolve, reject) => {
            const reader = new FileReader();
            reader.readAsDataURL(file);
            reader.onload = () => resolve(reader.result);
            reader.onerror = error => reject(error);
        });
    }

    function escapeHtml(text) {
        const div = document.createElement('div');
        div.textContent = text;
        return div.innerHTML;
    }

    function linkify(text) {
        const urlPattern = /(\b(https?|ftp|file):\/\/[-A-Z0-9+&@#\/%?=~_|!:,.;]*[-A-Z0-9+&@#\/%=~_|])/ig;
        return text.replace(urlPattern, '<a href="$1" target="_blank" rel="noopener noreferrer" class="post-link">$1</a>');
    }
});
