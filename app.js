// ==========================================
// 0. TRATAMENTO DE ERROS E LIMPEZA DE CACHE
// ==========================================
if (localStorage.getItem('fc_progress')) {
    const prog = JSON.parse(localStorage.getItem('fc_progress'));
    const keys = Object.keys(prog);
    if (keys.length > 0 && !isNaN(keys[0])) {
        localStorage.clear();
        console.log("Dados antigos limpos para compatibilidade.");
    }
}

// ==========================================
// 1. AGREGAÇÃO DOS BANCOS DE DADOS
// ==========================================
const allQuestions = [
    ...(window.DB_DIREITO_TRABALHO || []),
    ...(window.DB_DIREITO_PROCCIVIL || []),
    ...(window.DB_DIREITO_CIVIL || []),
    ...(window.DB_DIREITO_ADMINISTRATIVO || []),
    ...(window.DB_DIREITO_CONSTITUCIONAL || []),
    ...(window.DB_PROCESSUAL_TRABALHO || [])
];

// ==========================================
// 2. ESTADO DO SISTEMA
// ==========================================
let appState = {
    stats: JSON.parse(localStorage.getItem('fc_stats')) || { facil: 0, medio: 0, errei: 0 },
    config: JSON.parse(localStorage.getItem('fc_config')) || { diasFacil: 10, diasMedio: 5, diasErrei: 3 },
    progress: JSON.parse(localStorage.getItem('fc_progress')) || {}, 
    currentCards: [],
    currentIndex: 0,
    isReviewMode: false
};

function saveState() {
    localStorage.setItem('fc_stats', JSON.stringify(appState.stats));
    localStorage.setItem('fc_config', JSON.stringify(appState.config));
    localStorage.setItem('fc_progress', JSON.stringify(appState.progress));
}

// ==========================================
// FUNÇÃO DE EMBARALHAMENTO ROBUSTO (FISHER-YATES)
// ==========================================
function shuffleArray(array) {
    for (let i = array.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [array[i], array[j]] = [array[j], array[i]];
    }
    return array;
}

// ==========================================
// 3. NAVEGAÇÃO DE TELAS
// ==========================================
function switchView(viewId, element) {
    document.querySelectorAll('.view-section').forEach(el => el.classList.remove('active'));
    document.querySelectorAll('.nav-item').forEach(el => el.classList.remove('active'));
    
    document.getElementById(`view-${viewId}`).classList.add('active');
    if(element) element.classList.add('active');

    appState.isReviewMode = (viewId === 'revisao');

    if(viewId === 'revisao') renderReviewList();
    if(viewId === 'estatisticas') updateStatsUI();
    if(viewId === 'configuracoes') loadConfigUI();
    if(viewId === 'flashcards') loadCards();
}

// ==========================================
// 4. LÓGICA DE FILTROS E FLASHCARDS
// ==========================================
function initFilters() {
    const discSelect = document.getElementById('filter-disciplina');
    
    if (allQuestions.length === 0) {
        document.getElementById('card-area').innerHTML = `
            <div class="empty-state" style="color: #721c24;">
                <h3>⚠️ Erro: Bancos de dados não carregados!</h3>
                <p>Verifique se os arquivos estão na mesma pasta e com a extensão correta.</p>
            </div>`;
        return;
    }

    const disciplinas = [...new Set(allQuestions.map(item => item.disciplina))];
    discSelect.innerHTML = '<option value="">Todas as Disciplinas</option>';
    disciplinas.forEach(d => {
        discSelect.innerHTML += `<option value="${d}">${d}</option>`;
    });
}

function loadDisciplinas() {
    const disc = document.getElementById('filter-disciplina').value;
    const assuntoSelect = document.getElementById('filter-assunto');
    
    assuntoSelect.innerHTML = '<option value="">Todos os Assuntos</option>';
    
    if (disc) {
        const assuntos = [...new Set(allQuestions.filter(item => item.disciplina === disc).map(item => item.assunto))];
        assuntos.forEach(a => {
            assuntoSelect.innerHTML += `<option value="${a}">${a}</option>`;
        });
    }
    loadCards();
}

function loadCards() {
    if (allQuestions.length === 0) return;

    const disc = document.getElementById('filter-disciplina').value;
    const assunto = document.getElementById('filter-assunto').value;

    // Filtra os cartões que AINDA NÃO FORAM RESPONDIDOS
    let availableCards = allQuestions.filter(card => {
        const isAnswered = appState.progress[card.id] !== undefined;
        let matchDisc = disc ? card.disciplina === disc : true;
        let matchAssunto = assunto ? card.assunto === assunto : true;
        return !isAnswered && matchDisc && matchAssunto;
    });

    // Aplica o embaralhamento Fisher-Yates
    appState.currentCards = shuffleArray(availableCards); 
    appState.currentIndex = 0;
    renderCard();
}

function renderCard() {
    const cardArea = document.getElementById('card-area');
    
    if (appState.currentCards.length === 0) {
        cardArea.innerHTML = `
            <div class="empty-state">
                <h3 style="color: var(--primary);">🎉 Todas as questões foram respondidas!</h3>
                <p>As questões estudadas agora deverão aparecer apenas na aba de <strong>Revisão</strong>.</p>
            </div>
        `;
        return;
    }

    cardArea.innerHTML = `
        <div class="card-header">
            <span id="card-progress">Cartão #1</span>
            <span id="card-disciplina">Disciplina</span>
        </div>
        <div class="card-content">
            <p id="card-question">Carregando pergunta...</p>
            <div id="card-answer" style="display: none;" class="answer-box">
                <p id="card-answer-text"><strong>Resposta:</strong> ...</p>
            </div>
        </div>
        
        <div id="action-area" style="margin-top: 20px; text-align: center;">
            <button class="btn btn-outline" onclick="toggleAnswer()">Conferir Resposta</button>
        </div>

        <div class="feedback-buttons" id="feedback-area" style="display: none;">
            <button class="btn btn-green" onclick="handleFeedback('facil')">Acertei fácil</button>
            <button class="btn btn-yellow" onclick="handleFeedback('medio')">Mais ou menos</button>
            <button class="btn btn-red" onclick="handleFeedback('errei')">Errei</button>
        </div>
    `;

    const card = appState.currentCards[appState.currentIndex];

    document.getElementById('card-progress').innerText = `Cartão #${appState.currentIndex + 1} de ${appState.currentCards.length}`;
    document.getElementById('card-disciplina').innerText = `${card.disciplina} - ${card.assunto}`;
    document.getElementById('card-question').innerText = card.pergunta;
    document.getElementById('card-answer-text').innerText = card.resposta;
    
    document.getElementById('card-answer').style.display = 'none';
    document.getElementById('feedback-area').style.display = 'none';
    document.getElementById('action-area').style.display = 'block';
}

function toggleAnswer() {
    document.getElementById('card-answer').style.display = 'block';
    document.getElementById('action-area').style.display = 'none';
    document.getElementById('feedback-area').style.display = 'flex';
}

// ==========================================
// 5. LÓGICA DE FEEDBACK E ESPAÇAMENTO
// ==========================================
function handleFeedback(tipo) {
    const card = appState.currentCards[appState.currentIndex];
    appState.stats[tipo]++;
    
    let dias = appState.config.diasErrei; 
    if (tipo === 'facil') dias = appState.config.diasFacil;
    if (tipo === 'medio') dias = appState.config.diasMedio;

    const dataRevisao = new Date();
    dataRevisao.setDate(dataRevisao.getDate() + dias);
    const dataFormatada = dataRevisao.toISOString().split('T')[0];

    appState.progress[card.id] = {
        nextReview: dataFormatada,
        lastFeedback: tipo,
        disciplina: card.disciplina,
        pergunta: card.pergunta
    };

    saveState();
    
    if (appState.isReviewMode) {
        appState.currentCards.splice(appState.currentIndex, 1);
        if (appState.currentCards.length === 0) {
            alert("Revisão concluída!");
            switchView('revisao', document.querySelector('.nav-item:nth-child(2)'));
        } else {
            renderCard();
        }
    } else {
        appState.currentIndex++;
        renderCard();
    }
}

// ==========================================
// 6. LÓGICA DA TELA DE REVISÃO
// ==========================================
function renderReviewList() {
    const container = document.getElementById('review-list-container');
    const hoje = new Date().toISOString().split('T')[0];
    
    const pendentes = Object.entries(appState.progress).filter(([id, data]) => data.nextReview <= hoje);

    if (pendentes.length === 0) {
        container.innerHTML = '<p class="empty-state">Tudo em dia! Nenhuma revisão pendente para hoje.</p>';
        return;
    }

    container.innerHTML = '';
    pendentes.forEach(([id, data]) => {
        container.innerHTML += `
            <div class="review-item">
                <div>
                    <strong>${data.disciplina}</strong><br>
                    <span style="font-size: 0.85rem; color: var(--text-muted);">${data.pergunta.substring(0, 50)}...</span>
                </div>
                <div style="text-align: right; color: var(--red-text); font-weight: bold;">
                    Venceu em: ${data.nextReview.split('-').reverse().join('/')}
                </div>
            </div>
        `;
    });
}

function startReview() {
    const hoje = new Date().toISOString().split('T')[0];
    const pendentesIds = Object.entries(appState.progress)
        .filter(([id, data]) => data.nextReview <= hoje)
        .map(([id]) => id);

    if (pendentesIds.length === 0) {
        alert("Você não tem revisões pendentes para hoje!");
        return;
    }

    appState.currentCards = allQuestions.filter(c => pendentesIds.includes(c.id));
    appState.currentIndex = 0;
    appState.isReviewMode = true;
    
    document.querySelectorAll('.view-section').forEach(el => el.classList.remove('active'));
    document.querySelectorAll('.nav-item').forEach(el => el.classList.remove('active'));
    document.getElementById('view-flashcards').classList.add('active');
    document.querySelector('.nav-item:first-child').classList.add('active'); 
    
    renderCard();
}

// ==========================================
// 7. ESTATÍSTICAS E CONFIGURAÇÕES
// ==========================================
function updateStatsUI() {
    document.getElementById('stat-facil').innerText = appState.stats.facil;
    document.getElementById('stat-medio').innerText = appState.stats.medio;
    document.getElementById('stat-errei').innerText = appState.stats.errei;
    document.getElementById('stat-total').innerText = appState.stats.facil + appState.stats.medio + appState.stats.errei;
}

function loadConfigUI() {
    document.getElementById('conf-facil').value = appState.config.diasFacil;
    document.getElementById('conf-medio').value = appState.config.diasMedio;
    document.getElementById('conf-errei').value = appState.config.diasErrei;
}

function saveConfig() {
    appState.config.diasFacil = parseInt(document.getElementById('conf-facil').value);
    appState.config.diasMedio = parseInt(document.getElementById('conf-medio').value);
    appState.config.diasErrei = parseInt(document.getElementById('conf-errei').value);
    saveState();
    alert("Configurações salvas com sucesso!");
}

function resetSystem() {
    if (confirm("Tem certeza que deseja apagar todos os dados? O app voltará ao estado inicial.")) {
        localStorage.clear();
        location.reload();
    }
}

// ==========================================
// INICIALIZAÇÃO
// ==========================================
window.onload = () => {
    initFilters();
    loadCards();
};