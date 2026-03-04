document.addEventListener('DOMContentLoaded', () => {
    // --- FIREBASE CONFIGURATION ---
    const firebaseConfig = {
      apiKey: "AIzaSyAIB8MR_p_-Kna2V3Qxyk1T6xAGYwTuYTE",
      authDomain: "rotina-app-0.firebaseapp.com",
      projectId: "rotina-app-0",
      storageBucket: "rotina-app-0.firebasestorage.app",
      messagingSenderId: "73056328495",
      appId: "1:73056328495:web:8ff3af332543d04eaadfda"
    };

    // Initialize Firebase
    firebase.initializeApp(firebaseConfig);
    const auth = firebase.auth();
    const db = firebase.firestore();
    
    // Auth State Variables
    let currentUser = null;
    let isLoginMode = true; // true = SignIn, false = SignUp

    // --- DOM ELEMENTS ---
    const authModal = document.getElementById('authModal');
    const openAuthModalBtn = document.getElementById('openAuthModalBtn');
    const closeAuthModalBtn = document.getElementById('closeAuthModalBtn');
    const logoutBtn = document.getElementById('logoutBtn');
    const authForm = document.getElementById('authForm');
    const authEmailInput = document.getElementById('authEmail');
    const authPasswordInput = document.getElementById('authPassword');
    const authModalTitle = document.getElementById('authModalTitle');
    const authSubmitBtn = document.getElementById('authSubmitBtn');
    const authToggleBtn = document.getElementById('authToggleBtn');
    const authToggleText = document.getElementById('authToggleText');
    const authErrorMessage = document.getElementById('authErrorMessage');
    const routineCodeSection = document.getElementById('routineCodeSection');

    const timeGridContainer = document.getElementById('timeGridContainer');
    const daySelectorContainer = document.getElementById('daySelectorContainer');
    const appTitleElement = document.getElementById('appTitle');
    const titleRoutineCodeSpan = document.getElementById('titleRoutineCode');
    const nowActivityText = document.getElementById('nowActivityText');
    const routineCodeInput = document.getElementById('routineCodeInput');
    const loadRoutineBtn = document.getElementById('loadRoutineBtn');
    const copyDayBtn = document.getElementById('copyDayBtn');
    const clearAllBlocksHeaderBtn = document.getElementById('clearAllBlocksHeaderBtn');

    const assignActivityToSelectedBtn = document.getElementById('assignActivityToSelectedBtn');
    const clearSelectedBlocksBtn = document.getElementById('clearSelectedBlocksBtn');
    const saveRoutineCloudBtn = document.getElementById('saveRoutineCloudBtn');
    const manageActivitiesBtn = document.getElementById('manageActivitiesBtn');

    const activityModal = document.getElementById('activityModal');
    const closeActivityModalBtn = activityModal.querySelector('.close-button');
    const activityForm = document.getElementById('activityForm');
    const activityIdInput = document.getElementById('activityId');
    const activityNameInput = document.getElementById('activityName');
    const activityColorInput = document.getElementById('activityColor');
    const activityEmojiInput = document.getElementById('activityEmoji');
    const saveActivityBtn = document.getElementById('saveActivityBtn');
    const activitiesListUl = document.getElementById('activitiesList');

    const selectActivityForBlocksModal = document.getElementById('selectActivityForBlocksModal');
    const closeSelectActivityModalBtn = selectActivityForBlocksModal.querySelector('.close-button');
    const assignableActivitiesListUl = document.getElementById('assignableActivitiesList');
    const openCreateActivityFromSelectModalBtn = document.getElementById('openCreateActivityFromSelectModalBtn');

    const copyDayModal = document.getElementById('copyDayModal');
    const closeCopyDayModalBtn = copyDayModal.querySelector('.close-button');
    const copyFromDaySelect = document.getElementById('copyFromDaySelect');
    const copyToDayDisplay = document.getElementById('copyToDayDisplay');
    const confirmCopyDayBtn = document.getElementById('confirmCopyDayBtn');

    const loadingOverlay = document.getElementById('loadingOverlay');

    let activities = [];
    let timeGridData = {};
    let selectedBlockElements = new Set();
    
    const daysOfWeek = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat'];
    const dayLabels = { mon: 'Seg', tue: 'Ter', wed: 'Qua', thu: 'Qui', fri: 'Sex', sat: 'Sáb' };
    let currentDay = 'mon';
    let currentRoutineCode = '';

    const LS_KEY_PREFIX = 'rotina10_v12_'; // Nova versão
    const LS_LAST_ROUTINE_CODE = LS_KEY_PREFIX + 'lastRoutineCode';

    function updateAppTitle() {
        if (currentRoutineCode) {
            titleRoutineCodeSpan.textContent = ` ${currentRoutineCode}`;
        } else {
            titleRoutineCodeSpan.textContent = '';
        }
    }

    function getLocalStorageKeys(code) {
        return {
            activities: `${LS_KEY_PREFIX}activities_${code}`,
            grid: `${LS_KEY_PREFIX}grid_${code}`,
            currentDayView: `${LS_KEY_PREFIX}currentDayView_${code}`
        };
    }

    function initializeDefaultGridDataForCode(code) {
        if (code === null || typeof code === 'undefined') return;
        if (!timeGridData[code]) {
            timeGridData[code] = {};
        }
        daysOfWeek.forEach(day => {
            if (!timeGridData[code][day]) {
                timeGridData[code][day] = {};
            }
        });
    }
    
    function saveLocalData() {
        if (currentRoutineCode === null || typeof currentRoutineCode === 'undefined') return;
        const keys = getLocalStorageKeys(currentRoutineCode);
        localStorage.setItem(keys.activities, JSON.stringify(activities));
        localStorage.setItem(keys.grid, JSON.stringify(timeGridData[currentRoutineCode] || {}));
        localStorage.setItem(keys.currentDayView, currentDay);
        if (currentRoutineCode) {
            localStorage.setItem(LS_LAST_ROUTINE_CODE, currentRoutineCode);
        } else {
            localStorage.removeItem(LS_LAST_ROUTINE_CODE);
        }
    }

    function loadLocalData(code) {
        const effectiveCode = (code === null || typeof code === 'undefined') ? "" : code;
        const keys = getLocalStorageKeys(effectiveCode);
        const loadedActivities = localStorage.getItem(keys.activities);
        const loadedGridDataForCode = localStorage.getItem(keys.grid);
        const loadedDayView = localStorage.getItem(keys.currentDayView);

        activities = loadedActivities ? JSON.parse(loadedActivities) : [];
        timeGridData[effectiveCode] = loadedGridDataForCode ? JSON.parse(loadedGridDataForCode) : {};
        initializeDefaultGridDataForCode(effectiveCode);

        currentDay = (loadedDayView && daysOfWeek.includes(loadedDayView)) ? loadedDayView : getCurrentSystemDayKey();
        currentRoutineCode = effectiveCode;
        routineCodeInput.value = effectiveCode;
        updateAppTitle();
        return { success: true };
    }

    function loadInitialData() {
        const lastCode = localStorage.getItem(LS_LAST_ROUTINE_CODE);
        loadLocalData(lastCode || "");
    }
    
    function showLoading(show) { loadingOverlay.style.display = show ? 'block' : 'none'; }

    async function saveRoutineToCloud() {
        if (!currentUser) {
            alert("Você precisa fazer login para salvar a rotina na nuvem.");
            openModal(authModal);
            return;
        }

        try {
            showLoading(true);
            const dataToSave = {
                activities: activities,
                gridData: timeGridData[currentRoutineCode] || {},
                lastSavedAt: firebase.firestore.FieldValue.serverTimestamp()
            };
            
            await db.collection("routines").doc(currentUser.uid).set(dataToSave);
            // alert("Sucesso! Sua rotina foi salva na nuvem.");
            saveLocalData();
        } catch (error) {
            console.error("Erro ao salvar no Firestore:", error);
            alert("Falha ao salvar na nuvem. Verifique sua conexão.");
        } finally {
            showLoading(false);
        }
    }

    async function loadRoutineFromCloud() {
        if (!currentUser) return; // Silent return if not logged in
        
        try {
            showLoading(true);
            const doc = await db.collection("routines").doc(currentUser.uid).get();
            
            if (doc.exists) {
                const data = doc.data();
                if (data.activities && data.gridData) {
                    activities = data.activities;
                    timeGridData[currentRoutineCode] = data.gridData;
                    
                    initializeDefaultGridDataForCode(currentRoutineCode);
                    currentDay = getCurrentSystemDayKey();
                    saveLocalData();
                    updateAppTitle();
                    renderActivitiesList();
                    selectDay(currentDay);
                } else {
                    console.warn("Dados da nuvem em formato inesperado.");
                }
            } else {
                console.log("Nenhuma rotina salva encontrada para este usuário na nuvem.");
                // Se não tem, ele usará a local vazia que já foi criada na inicialização.
            }
        } catch (error) {
            console.error("Erro ao carregar do Firestore:", error);
            alert("Falha ao carregar dados da nuvem. Trabalhando offline se houver cache.");
            // Fallback load local
            loadLocalData(currentRoutineCode);
            renderActivitiesList();
            updateGridAppearance();
        } finally {
            showLoading(false);
        }
    }
    
    function handleRoutineCodeChange() {
        // Ocultado na interface, mas mantido caso precise.
        // A fonte de verdade agora é o currentUser
        const newCode = routineCodeInput.value.trim().toLowerCase();
        if (newCode && newCode !== currentRoutineCode) {
            currentRoutineCode = newCode;
            titleRoutineCode.textContent = currentRoutineCode;
        }
    }

    function getCurrentSystemDayKey() {
        const dayIndex = new Date().getDay();
        return dayIndex === 0 ? 'sat' : daysOfWeek[dayIndex - 1] || 'mon';
    }

    function createDaySelectorButtons() {
        daySelectorContainer.innerHTML = '';
        const systemTodayKey = getCurrentSystemDayKey();
        daysOfWeek.forEach(dayKey => {
            const button = document.createElement('button');
            button.classList.add('day-btn'); button.dataset.day = dayKey; button.textContent = dayLabels[dayKey];
            if (dayKey === currentDay) button.classList.add('active');
            if (dayKey === systemTodayKey) button.classList.add('is-today');
            button.addEventListener('click', () => selectDay(dayKey));
            daySelectorContainer.appendChild(button);
        });
    }

    function selectDay(dayKey) {
        currentDay = dayKey;
        selectedBlockElements.forEach(block => block.classList.remove('selected'));
        selectedBlockElements.clear();
        updateGridAppearance();
        updateDaySelectorActiveState();
        updateHeaderActionButtonsState();
        saveLocalData();
    }

    function updateDaySelectorActiveState() {
        const systemTodayKey = getCurrentSystemDayKey();
        document.querySelectorAll('.day-btn').forEach(btn => {
            btn.classList.toggle('active', btn.dataset.day === currentDay);
            btn.classList.toggle('is-today', btn.dataset.day === systemTodayKey);
        });
    }
    
    function getDisplayOrderHours() {
        const hours = [];
        for (let h = 6; h <= 23; h++) hours.push(h); // Grade de 06:00 a 23:50
        return hours;
    }

    function generateTimeGrid() {
        // ... (Mantendo a wrapper class #timeGridContainer no HTML mas formatando o flex via CSS puro ainda por causa das dinâmicas. Vou limpar as classes no JS)
        timeGridContainer.innerHTML = '';
        const displayHours = getDisplayOrderHours();
        displayHours.forEach(hour => {
            const hourLabel = document.createElement('div');
            hourLabel.classList.add('hour-label', 'text-center', 'py-1', 'border-b', 'border-border-color', 'font-bold', 'text-text-secondary', 'cursor-pointer', 'rounded-md', 'transition-colors', 'hover:bg-white/5'); 
            hourLabel.textContent = `${String(hour).padStart(2, '0')}:00`;
            hourLabel.dataset.hour = hour;
            hourLabel.addEventListener('click', () => handleHourLabelClick(hour));
            timeGridContainer.appendChild(hourLabel);
            for (let minuteBlock = 0; minuteBlock < 6; minuteBlock++) {
                const cellWrapper = document.createElement('div'); 
                cellWrapper.classList.add('block-cell-wrapper', 'flex', 'flex-col', 'items-center', 'justify-center', 'relative');
                
                const block = document.createElement('div'); 
                block.classList.add('time-block');
                const blockId = `block_${String(hour).padStart(2, '0')}_${minuteBlock}`;
                block.dataset.id = blockId; block.dataset.hour = hour; 
                block.dataset.minuteIndex = minuteBlock;
                block.addEventListener('click', () => handleBlockClick(block));
                cellWrapper.appendChild(block);
                
                const timeLabel = document.createElement('div'); 
                timeLabel.classList.add('block-time-label', 'text-[0.65em]', 'text-text-secondary', 'mt-1', 'font-bold');
                timeLabel.textContent = `${String(hour).padStart(2, '0')}:${String(minuteBlock * 10).padStart(2, '0')}`;
                cellWrapper.appendChild(timeLabel);
                timeGridContainer.appendChild(cellWrapper);
            }
        });
        updateGridAppearance();
    }

    function updateBlockStatesAndTime() {
        const now = new Date();
        const systemDayKey = getCurrentSystemDayKey();
        const currentHourSystem = now.getHours();
        const currentMinuteSystem = now.getMinutes();
        const currentMinuteBlockIndexSystem = Math.floor(currentMinuteSystem / 10);

        const isViewingSystemToday = currentDay === systemDayKey;

        document.querySelectorAll('.time-block').forEach(block => {
            const blockHour = parseInt(block.dataset.hour);
            const blockMinuteIndex = parseInt(block.dataset.minuteIndex);
            
            block.classList.remove('is-past', 'is-current', 'is-future', 'has-activity', 'viewing-today');
            block.style.backgroundColor = ''; 
            block.style.borderColor = ''; 
            block.style.boxShadow = ''; 
            block.style.opacity = ''; // Reset opacidade

            const dayData = (timeGridData[currentRoutineCode] && timeGridData[currentRoutineCode][currentDay]) || {};
            const activityIdForBlock = dayData[block.dataset.id];
            const activity = activityIdForBlock ? activities.find(act => act.id === activityIdForBlock) : null;

            if (activity) {
                block.classList.add('has-activity');
                block.textContent = activity.emoji || '';
            } else {
                block.textContent = '';
            }

            if (isViewingSystemToday) {
                block.classList.add('viewing-today');
                let state = '';
                // Para a grade de 06:00 - 23:50 (não há mais madrugada de "outro dia" na grade atual)
                if (blockHour < currentHourSystem || (blockHour === currentHourSystem && blockMinuteIndex < currentMinuteBlockIndexSystem)) {
                    state = 'is-past';
                } else if (blockHour === currentHourSystem && blockMinuteIndex === currentMinuteBlockIndexSystem) {
                    state = 'is-current';
                } else {
                    state = 'is-future';
                }
                block.classList.add(state);

                // Aplicar estilos dinâmicos APENAS para o dia atual do sistema
                if (state === 'is-future' && activity) {
                    block.style.borderColor = activity.color;
                } else if (state === 'is-current') {
                    if (activity) {
                        block.style.backgroundColor = activity.color; 
                        block.style.borderColor = activity.color; 
                        block.style.boxShadow = `0 0 10px ${activity.color}`;
                    } else {
                        const currentHighlight = getComputedStyle(document.documentElement).getPropertyValue('--block-current-border-highlight').trim();
                        block.style.borderColor = currentHighlight;
                        block.style.boxShadow = `0 0 8px ${currentHighlight}`;
                    }
                } else if (activity) { // Para passado com atividade (no dia atual do sistema)
                     block.style.backgroundColor = activity.color;
                     if (!block.classList.contains('selected')) { // Não sobrescreve borda de seleção
                        block.style.borderColor = activity.color;
                     }
                }
            } else { // Para dias que NÃO SÃO o dia atual do sistema
                if (activity) {
                    block.style.backgroundColor = activity.color;
                    // Borda padrão ou da atividade se não selecionado
                    block.style.borderColor = block.classList.contains('selected') ? 
                        getComputedStyle(document.documentElement).getPropertyValue('--block-selected-border-color').trim() : 
                        activity.color;
                }
                // Opacidade é 1 por padrão (removida das classes de estado se não for viewing-today)
            }
            
            if (block.classList.contains('selected')) {
                const selectedBorderColor = getComputedStyle(document.documentElement).getPropertyValue('--block-selected-border-color').trim();
                const selectedShadowColor = getComputedStyle(document.documentElement).getPropertyValue('--block-selected-shadow-color').trim();
                block.style.borderColor = selectedBorderColor; // Força a borda de seleção
                block.style.boxShadow = `0 0 0 1.5px ${selectedBorderColor}, 0 0 6px ${selectedShadowColor}`;
            }
        });
        updateCurrentActivityDisplay(now, systemDayKey, currentHourSystem, currentMinuteBlockIndexSystem);
    }

    function updateCurrentActivityDisplay(now, systemDayKey, currentHourSystem, currentMinuteBlockIndexSystem) {
        if (!currentRoutineCode && currentRoutineCode !== "") { 
            nowActivityText.textContent = '-';
            nowActivityText.style.color = '';
            return; 
        }
        const blockId = `block_${String(currentHourSystem).padStart(2, '0')}_${currentMinuteBlockIndexSystem}`;
        // "Agora:" sempre se refere ao dia atual do sistema, não ao 'currentDay' da grade.
        const dayDataForSystemToday = (timeGridData[currentRoutineCode] && timeGridData[currentRoutineCode][systemDayKey]) || {};
        const activityId = dayDataForSystemToday[blockId];
        if (activityId) {
            const activity = activities.find(act => act.id === activityId);
            if (activity) {
                nowActivityText.textContent = `${activity.emoji || ''} ${activity.name}`;
                nowActivityText.style.color = activity.color;
            } else {
                nowActivityText.textContent = '-';
                nowActivityText.style.color = '';
            }
        } else {
            nowActivityText.textContent = '-';
            nowActivityText.style.color = '';
        }
    }

    function handleHourLabelClick(hour) {
        const blocksInRow = Array.from(timeGridContainer.querySelectorAll(`.time-block[data-hour="${hour}"]`));
        const allSelectedInRow = blocksInRow.every(block => selectedBlockElements.has(block));
        blocksInRow.forEach(block => {
            if (allSelectedInRow) { selectedBlockElements.delete(block); block.classList.remove('selected'); }
            else { selectedBlockElements.add(block); block.classList.add('selected'); }
        });
        updateHeaderActionButtonsState();
    }
    function handleBlockClick(blockElement) {
        if (selectedBlockElements.has(blockElement)) {
            selectedBlockElements.delete(blockElement); blockElement.classList.remove('selected');
        } else {
            selectedBlockElements.add(blockElement); blockElement.classList.add('selected');
        }
        updateHeaderActionButtonsState();
    }

    function updateHeaderActionButtonsState() {
        const hasSelection = selectedBlockElements.size > 0;
        assignActivityToSelectedBtn.disabled = !hasSelection;
        clearSelectedBlocksBtn.disabled = !hasSelection;
        const currentDayGrid = (timeGridData[currentRoutineCode] && timeGridData[currentRoutineCode][currentDay]) || {};
        clearAllBlocksHeaderBtn.disabled = Object.keys(currentDayGrid).length === 0 && !hasSelection ;
        saveRoutineCloudBtn.disabled = !currentRoutineCode;
    }

    function assignActivityToSelectedBlocks(activityId) {
        if (!currentRoutineCode && currentRoutineCode !== "") return;
        if (!timeGridData[currentRoutineCode]) timeGridData[currentRoutineCode] = {};
        if (!timeGridData[currentRoutineCode][currentDay]) timeGridData[currentRoutineCode][currentDay] = {};
        selectedBlockElements.forEach(blockEl => {
            timeGridData[currentRoutineCode][currentDay][blockEl.dataset.id] = activityId;
            blockEl.classList.remove('selected');
        });
        selectedBlockElements.clear(); updateHeaderActionButtonsState(); saveLocalData();
        closeModal(selectActivityForBlocksModal); updateGridAppearance();
    }
    function clearSelectedBlocksAction() {
        if (selectedBlockElements.size === 0 || ( !currentRoutineCode && currentRoutineCode !== "") ) return;
        if (!timeGridData[currentRoutineCode] || !timeGridData[currentRoutineCode][currentDay]) return;
        selectedBlockElements.forEach(blockEl => {
            delete timeGridData[currentRoutineCode][currentDay][blockEl.dataset.id];
            blockEl.classList.remove('selected');
        });
        selectedBlockElements.clear(); updateHeaderActionButtonsState(); saveLocalData();
        updateGridAppearance();
    }
    function clearAllBlocksForCurrentDay() {
        if (!currentRoutineCode && currentRoutineCode !== "") return;
        if (!confirm(`Limpar TODAS as atividades de ${dayLabels[currentDay]} para '${currentRoutineCode || "rotina local sem código"}'?`)) return;
        if (timeGridData[currentRoutineCode]) timeGridData[currentRoutineCode][currentDay] = {};
        selectedBlockElements.forEach(block => block.classList.remove('selected'));
        selectedBlockElements.clear(); 
        updateGridAppearance(); saveLocalData();
    }

    function updateBlockAppearance(blockElement, activityId) {
        if (!blockElement) return;
        const activity = activityId ? activities.find(act => act.id === activityId) : null;
        blockElement.classList.toggle('has-activity', !!activity);
        blockElement.textContent = activity ? (activity.emoji || '') : '';
    }

    function updateGridAppearance() {
        const currentDayGridData = (timeGridData[currentRoutineCode] && timeGridData[currentRoutineCode][currentDay]) || {};
        document.querySelectorAll('.time-block').forEach(block => {
            const activityId = currentDayGridData[block.dataset.id];
            updateBlockAppearance(block, activityId);
            block.classList.toggle('selected', selectedBlockElements.has(block));
        });
        updateBlockStatesAndTime();
        updateHeaderActionButtonsState();
    }
    
    function openModal(modalElement) { modalElement.style.display = 'block'; }
    function closeModal(modalElement) { modalElement.style.display = 'none'; }
    function resetActivityForm() {
        activityForm.reset(); activityIdInput.value = '';
        activityColorInput.value = '#FFFFFF';
        activityEmojiInput.value = ''; saveActivityBtn.textContent = 'Adicionar Atividade';
    }

    // --- INIT AUTH OBSERVER ---
    auth.onAuthStateChanged((user) => {
        if (user) {
            // User is signed in.
            currentUser = user;
            openAuthModalBtn.style.display = 'none';
            logoutBtn.style.display = 'inline-block';
            
            // Set routine code to user email (or you could use uid)
            currentRoutineCode = user.email.split('@')[0];
            titleRoutineCode.textContent = currentRoutineCode;
            routineCodeInput.value = currentRoutineCode;
            
            // Optional: Hide routineCodeSection completely since it's driven by Auth now
            routineCodeSection.style.display = 'none';
            
            // Auto-load data for this user
            loadRoutineFromCloud();
            closeModal(authModal);
        } else {
            // No user is signed in.
            currentUser = null;
            openAuthModalBtn.style.display = 'inline-block';
            logoutBtn.style.display = 'none';
            
            // Reset state
            currentRoutineCode = '';
            titleRoutineCode.textContent = '(Não logado)';
            routineCodeSection.style.display = 'none'; // Keep hidden, force them to login
            
            // Limpar grid da tela silenciosamente
            timeGridData = {};
            selectedBlockElements.forEach(block => block.classList.remove('selected'));
            selectedBlockElements.clear();
            updateGridAppearance();
            
            renderActivitiesList();
        }
    });

    // --- AUTH MODAL LOGIC ---
    openAuthModalBtn.addEventListener('click', () => {
        authErrorMessage.style.display = 'none';
        authForm.reset();
        openModal(authModal);
    });

    closeAuthModalBtn.addEventListener('click', () => {
        closeModal(authModal);
    });

    authToggleText.addEventListener('click', (e) => {
        if (e.target.tagName === 'A' || e.target.id === 'authToggleBtn') {
            e.preventDefault();
            isLoginMode = !isLoginMode;
            authErrorMessage.style.display = 'none';
            
            if (isLoginMode) {
                authModalTitle.textContent = 'Entrar';
                authSubmitBtn.textContent = 'Entrar';
                authToggleText.innerHTML = 'Ainda não tem conta? <a href="#" id="authToggleBtn">Criar uma agora</a>';
            } else {
                authModalTitle.textContent = 'Criar Conta';
                authSubmitBtn.textContent = 'Registrar';
                authToggleText.innerHTML = 'Já tem conta? <a href="#" id="authToggleBtn">Fazer login</a>';
            }
        }
    });

    authForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const email = authEmailInput.value.trim();
        const password = authPasswordInput.value.trim();
        authErrorMessage.style.display = 'none';
        
        try {
            showLoading(true);
            if (isLoginMode) {
                await auth.signInWithEmailAndPassword(email, password);
            } else {
                await auth.createUserWithEmailAndPassword(email, password);
            }
            // onAuthStateChanged will handle the UI update and Modal closing
        } catch (error) {
            console.error("Auth error:", error);
            authErrorMessage.textContent = error.message;
            // Translate common Firebase errors for the UI if desired
            if(error.code === 'auth/invalid-credential' || error.code === 'auth/wrong-password'){
                authErrorMessage.textContent = "E-mail ou senha incorretos.";
            } else if (error.code === 'auth/email-already-in-use') {
                authErrorMessage.textContent = "Este e-mail já está em uso.";
            } else if (error.code === 'auth/weak-password') {
                authErrorMessage.textContent = "A senha deve ter pelo menos 6 caracteres.";
            }
            authErrorMessage.style.display = 'block';
        } finally {
            showLoading(false);
        }
    });

    logoutBtn.addEventListener('click', () => {
        auth.signOut().catch(console.error);
    });

    // --- EXISTING MODAL LOGIC ---
    manageActivitiesBtn.addEventListener('click', () => { resetActivityForm(); renderActivitiesList(); openModal(activityModal); });
    closeActivityModalBtn.addEventListener('click', () => closeModal(activityModal));

    activityForm.addEventListener('submit', (e) => {
        e.preventDefault();
        const id = activityIdInput.value; const name = activityNameInput.value.trim();
        const color = activityColorInput.value; const emoji = activityEmojiInput.value;
        if (!name) { alert('Nome obrigatório.'); return; }
        if (id) {
            const index = activities.findIndex(act => act.id === id);
            if (index > -1) activities[index] = { ...activities[index], name, color, emoji };
        } else { activities.push({ id: `act_${Date.now()}`, name, color, emoji }); }
        saveLocalData(); renderActivitiesList(); updateGridAppearance(); resetActivityForm();
    });
    
    function moveActivity(activityId, direction) {
        const index = activities.findIndex(act => act.id === activityId);
        if (index === -1) return;
        if (direction === 'up' && index > 0) { [activities[index - 1], activities[index]] = [activities[index], activities[index - 1]]; }
        else if (direction === 'down' && index < activities.length - 1) { [activities[index], activities[index + 1]] = [activities[index + 1], activities[index]]; }
        saveLocalData(); renderActivitiesList();
        if(selectActivityForBlocksModal.style.display === 'block') renderAssignableActivitiesList();
        updateGridAppearance();
    }

    function renderActivitiesList() {
        activitiesListUl.innerHTML = '';
        if (activities.length === 0) { activitiesListUl.innerHTML = `<li style="text-align:center; color: var(--text-color-secondary);">Nenhuma atividade.</li>`; return; }
        activities.forEach((activity, index) => createActivityListItem(activity, activitiesListUl, true, index, activities.length));
    }
    
    function createActivityListItem(activity, listElement, includeActions, index, totalActivities) {
        const li = document.createElement('li'); 
        li.dataset.activityId = activity.id;
        li.classList.add('p-2.5', 'border-b', 'border-border-color', 'flex', 'items-center', 'justify-between', 'cursor-default', 'transition-colors', 'hover:bg-white/5');
        
        const infoDiv = document.createElement('div'); 
        infoDiv.classList.add('flex', 'items-center', 'gap-2.5');
        
        const colorPreview = document.createElement('span'); 
        colorPreview.classList.add('inline-block', 'w-4', 'h-4', 'rounded-full', 'border', 'border-border-color');
        colorPreview.style.backgroundColor = activity.color;
        
        const nameEmojiSpan = document.createElement('span'); 
        nameEmojiSpan.classList.add('font-bold', 'text-sm');
        nameEmojiSpan.textContent = `${activity.emoji || ''} ${activity.name}`;
        
        infoDiv.appendChild(colorPreview); infoDiv.appendChild(nameEmojiSpan); li.appendChild(infoDiv);
        
        if (includeActions) {
            const actionsDiv = document.createElement('div'); 
            actionsDiv.classList.add('flex', 'gap-1.5', 'items-center');
            
            const btnClasses = ['bg-transparent', 'border', 'border-border-color', 'rounded-md', 'text-text-color', 'cursor-pointer', 'transition-colors', 'min-w-[20px]', 'leading-none'];
            
            const upBtn = document.createElement('button'); upBtn.innerHTML = '▲'; 
            upBtn.classList.add(...btnClasses, 'text-[1em]', 'px-1', 'py-0.5', 'hover:bg-[#3f3f3f]');
            upBtn.title = "Mover para cima"; upBtn.disabled = (index === 0);
            upBtn.onclick = (e) => { e.stopPropagation(); moveActivity(activity.id, 'up'); }; actionsDiv.appendChild(upBtn);
            
            const downBtn = document.createElement('button'); downBtn.innerHTML = '▼'; 
            downBtn.classList.add(...btnClasses, 'text-[1em]', 'px-1', 'py-0.5', 'hover:bg-[#3f3f3f]');
            downBtn.title = "Mover para baixo"; downBtn.disabled = (index === totalActivities - 1);
            downBtn.onclick = (e) => { e.stopPropagation(); moveActivity(activity.id, 'down'); }; actionsDiv.appendChild(downBtn);
            
            const editBtn = document.createElement('button'); editBtn.textContent = '✏️'; 
            editBtn.classList.add(...btnClasses, 'text-lg', 'px-1.5', 'py-1', 'hover:bg-warning', 'hover:border-warning', 'hover:text-primary-bg');
            editBtn.onclick = (e) => { e.stopPropagation(); prepareEditActivity(activity); }; actionsDiv.appendChild(editBtn);
            
            const deleteBtn = document.createElement('button'); deleteBtn.textContent = '🗑️'; 
            deleteBtn.classList.add(...btnClasses, 'text-lg', 'px-1.5', 'py-1', 'border-danger', 'text-danger', 'hover:bg-danger', 'hover:text-white');
            deleteBtn.onclick = (e) => { e.stopPropagation(); deleteActivity(activity.id); }; actionsDiv.appendChild(deleteBtn);
            
            li.appendChild(actionsDiv);
        } else { 
            li.classList.remove('cursor-default');
            li.classList.add('cursor-pointer', 'hover:bg-accent-hover');
            li.addEventListener('click', () => assignActivityToSelectedBlocks(activity.id)); 
        }
        listElement.appendChild(li);
    }

    function prepareEditActivity(activity) {
        activityIdInput.value = activity.id; activityNameInput.value = activity.name;
        activityColorInput.value = activity.color; activityEmojiInput.value = activity.emoji || '';
        saveActivityBtn.textContent = 'Salvar Alterações'; activityNameInput.focus();
    }

    function deleteActivity(activityIdToDelete) {
        if (!confirm('Excluir esta atividade? Ela será removida de TODOS OS DIAS e códigos.')) return;
        activities = activities.filter(act => act.id !== activityIdToDelete);
        Object.keys(timeGridData).forEach(code => {
            daysOfWeek.forEach(dayKey => {
                if (timeGridData[code] && timeGridData[code][dayKey]) {
                    Object.keys(timeGridData[code][dayKey]).forEach(blockId => {
                        if (timeGridData[code][dayKey][blockId] === activityIdToDelete) delete timeGridData[code][dayKey][blockId];
                    });
                }
            });
        });
        saveLocalData(); renderActivitiesList(); updateGridAppearance(); resetActivityForm();
    }

    assignActivityToSelectedBtn.addEventListener('click', () => {
        if (assignActivityToSelectedBtn.disabled) return;
        renderAssignableActivitiesList(); openModal(selectActivityForBlocksModal);
    });
    closeSelectActivityModalBtn.addEventListener('click', () => closeModal(selectActivityForBlocksModal));
    openCreateActivityFromSelectModalBtn.addEventListener('click', () => {
        closeModal(selectActivityForBlocksModal); resetActivityForm();
        renderActivitiesList(); openModal(activityModal);
    });
    function renderAssignableActivitiesList() {
        assignableActivitiesListUl.innerHTML = '';
        if (activities.length === 0) { assignableActivitiesListUl.innerHTML = `<li style="text-align:center; color: var(--text-color-secondary);">Nenhuma atividade.</li>`; return; }
        activities.forEach(activity => createActivityListItem(activity, assignableActivitiesListUl, false));
    }

    function populateCopyDayModal() {
        copyFromDaySelect.innerHTML = '';
        daysOfWeek.forEach(dayKey => {
            if (dayKey === currentDay) return;
            const option = document.createElement('option'); option.value = dayKey; option.textContent = dayLabels[dayKey];
            copyFromDaySelect.appendChild(option);
        });
        copyToDayDisplay.textContent = dayLabels[currentDay];
    }
    copyDayBtn.addEventListener('click', () => {
        if (!currentRoutineCode && currentRoutineCode !== "") { alert("Defina um código de rotina."); return; }
        populateCopyDayModal(); openModal(copyDayModal);
    });
    closeCopyDayModalBtn.addEventListener('click', () => closeModal(copyDayModal));
    confirmCopyDayBtn.addEventListener('click', () => {
        const fromDayKey = copyFromDaySelect.value; const toDayKey = currentDay;
        if (!fromDayKey) { alert("Selecione um dia de origem."); return; }
        
        if (timeGridData[currentRoutineCode] && timeGridData[currentRoutineCode][fromDayKey]) {
            timeGridData[currentRoutineCode][toDayKey] = JSON.parse(JSON.stringify(timeGridData[currentRoutineCode][fromDayKey]));
        } else { timeGridData[currentRoutineCode][toDayKey] = {}; }
        saveLocalData(); updateGridAppearance();
        
        closeModal(copyDayModal);
    });

    window.addEventListener('click', (event) => {
        if (event.target === activityModal) closeModal(activityModal);
        if (event.target === selectActivityForBlocksModal) closeModal(selectActivityForBlocksModal);
        if (event.target === copyDayModal) closeModal(copyDayModal);
    });
    clearSelectedBlocksBtn.addEventListener('click', clearSelectedBlocksAction);
    clearAllBlocksHeaderBtn.addEventListener('click', clearAllBlocksForCurrentDay);
    saveRoutineCloudBtn.addEventListener('click', saveRoutineToCloud);
    loadRoutineBtn.addEventListener('click', loadRoutineFromCloud);
    routineCodeInput.addEventListener('change', handleRoutineCodeChange);

    loadInitialData();
    createDaySelectorButtons();
    generateTimeGrid();
    setInterval(updateBlockStatesAndTime, 30000);
});