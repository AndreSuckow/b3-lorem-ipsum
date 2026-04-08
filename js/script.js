const scorm = window.pipwerks?.SCORM;
let isLMS = false;
const pageCount = 7;
let godModeActive = false;
let lastCompletedPage = 0;
let page3VideoCompleted = false;
let menuMarkersHydrated = false;
let scrollRevealObserver = null;

const state = {
    scoreRaw: '0',
    lessonLocation: 'page-0',
    lessonStatus: 'incomplete'
};
const pageProgress = {
    0: 0,
    1: 0,
    2: 0,
    3: 0,
    4: 0,
    5: 0,
    6: 0,
    7: 0
};

const progressValue = document.getElementById('progressValue');
const courseProgressFill = document.getElementById('courseProgressFill');
const mainScrollProgressFill = document.getElementById('mainScrollProgressFill');
const menuButtons = document.querySelectorAll('.menu-item');
const pages = document.querySelectorAll('.page');
const menuToggle = document.getElementById('menuToggle');
const appShell = document.querySelector('.app-shell');
const submenuToggles = document.querySelectorAll('.submenu-toggle');

function scormInit() {
    if (!scorm) {
        console.warn('SCORM API wrapper not found. Executando em modo local.');
        return false;
    }

    scorm.version = '1.2';
    isLMS = scorm.init();

    if (!isLMS) {
        console.warn('SCORM initialization failed. Not connected to an LMS.');
        return false;
    }

    scorm.set('cmi.core.score.min', '0');
    scorm.set('cmi.core.score.max', '100');

    state.scoreRaw = scorm.get('cmi.core.score.raw') || '0';
    state.lessonLocation = scorm.get('cmi.core.lesson_location') || 'page-0';
    state.lessonStatus = scorm.get('cmi.core.lesson_status') || 'incomplete';

    const progress = Number(state.scoreRaw) || 0;
    if (progress > 0) {
        state.scoreRaw = progress.toFixed(2).toString();
    }

    console.info(`[SCORM LMS] loaded: progress=${state.scoreRaw}% location=${state.lessonLocation} status=${state.lessonStatus}`);
    return true;
}

function reportProgress() {
    const label = isLMS ? '[SCORM LMS]' : '[SCORM LOCAL]';
    const pageIndex = Number(state.lessonLocation.replace('page-', '')) || 0;
    console.info(`${label} page=${pageIndex} progress=${state.scoreRaw}% status=${state.lessonStatus} location=${state.lessonLocation}`);
}

function saveState() {
    if (!scorm || !isLMS) {
        return;
    }

    scorm.set('cmi.core.score.raw', state.scoreRaw);
    scorm.set('cmi.core.lesson_location', state.lessonLocation);
    scorm.set('cmi.core.lesson_status', state.lessonStatus);
    scorm.save();
    reportProgress();
}

function endSession() {
    if (!scorm || !isLMS) {
        return;
    }

    scorm.save();
    scorm.quit();
}

function getActivePage() {
    return document.querySelector('.page.active');
}

function getCurrentPageIndex() {
    const active = getActivePage();
    return active ? Number(active.dataset.page) : 0;
}

function updateMenuMarkers() {
    menuButtons.forEach((button) => {
        const page = Number(button.dataset.page);
        const circle = button.querySelector('.menu-item-circle');
        const ratio = pageProgress[page] || 0;
        if (circle) {
            circle.style.setProperty('--progress', ratio * 360);
            const isCompleted = ratio >= 1;
            const wasCompleted = circle.dataset.wasCompleted === '1';
            circle.classList.toggle('completed', isCompleted);

            if (menuMarkersHydrated && isCompleted && !wasCompleted) {
                circle.classList.add('just-completed');
            } else {
                circle.classList.remove('just-completed');
            }

            circle.dataset.wasCompleted = isCompleted ? '1' : '0';
        }
        if (page === getCurrentPageIndex()) {
            button.classList.add('active');
        } else {
            button.classList.remove('active');
        }
    });
    menuMarkersHydrated = true;
}

function updateCourseProgressBar() {
    if (courseProgressFill) {
        courseProgressFill.style.width = `${state.scoreRaw}%`;
    }
}

function updateMainScrollProgress(ratio) {
    if (!mainScrollProgressFill) {
        return;
    }
    const normalizedRatio = Number.isFinite(ratio) ? Math.min(1, Math.max(0, ratio)) : 0;
    mainScrollProgressFill.style.width = `${(normalizedRatio * 100).toFixed(2)}%`;
}

function isMobileView() {
    return window.matchMedia('(max-width: 720px)').matches;
}

function adjustSidebarForViewport(pageIndex) {
    const sidebar = document.querySelector('.sidebar');
    const isMobile = isMobileView();

    if (pageIndex === 0) {
        appShell.classList.remove('with-sidebar', 'collapsed');
        if (sidebar) {
            sidebar.classList.remove('visible');
        }
        return;
    }

    appShell.classList.add('with-sidebar');
    if (sidebar) {
        sidebar.classList.add('visible');
    }

    if (isMobile) {
        appShell.classList.add('collapsed');
    } else {
        appShell.classList.remove('collapsed');
    }
}

function updateProgress() {
    const pageIndex = getCurrentPageIndex();

    if (pageIndex === 0) {
        state.lessonLocation = 'page-0';
        progressValue.textContent = `${state.scoreRaw}%`;
        updateCourseProgressBar();
        updateMainScrollProgress(0);
        updateMenuMarkers();
        reportProgress();
        return;
    }

    const active = getActivePage();
    const pageBody = active.querySelector('.page-body');
    const pageTop = pageBody.getBoundingClientRect().top + window.scrollY;
    const scrollTop = window.scrollY - pageTop;
    const availableScroll = pageBody.scrollHeight - window.innerHeight;
    const ratio = availableScroll <= 0
        ? 1
        : Math.min(1, Math.max(0, scrollTop / availableScroll));
    updateMainScrollProgress(ratio);
    pageProgress[pageIndex] = Math.max(pageProgress[pageIndex], ratio);
    const pageRange = 100 / pageCount;
    const pageOffset = (pageIndex - 1) * pageRange;
    const progress = pageOffset + ratio * pageRange;
    const normalized = Math.min(100, Math.max(0, Number(progress.toFixed(2))));

    if (normalized <= Number(state.scoreRaw)) {
        updateMenuMarkers();
        updateCourseProgressBar();
        return;
    }

    state.scoreRaw = normalized.toString();
    state.lessonStatus = normalized >= 100 ? 'completed' : 'incomplete';
    state.lessonLocation = `page-${pageIndex}`;
    progressValue.textContent = `${state.scoreRaw}%`;
    updateCourseProgressBar();
    updateMenuMarkers();
    saveState();
}

function completePage(pageIndex) {
    if (pageIndex <= 0) {
        return;
    }

    pageProgress[pageIndex] = 1;
    const pageRange = 100 / pageCount;
    const completedProgress = Math.min(100, Number((pageIndex * pageRange).toFixed(2)));

    if (completedProgress > Number(state.scoreRaw)) {
        state.scoreRaw = completedProgress.toString();
        state.lessonStatus = completedProgress >= 100 ? 'completed' : 'incomplete';
        state.lessonLocation = `page-${pageIndex}`;
        saveState();
    }

    progressValue.textContent = `${state.scoreRaw}%`;
    updateCourseProgressBar();
    updateMenuMarkers();
}

function unlockNextPage(currentPageIndex) {
    // Em godMode, não precisa desbloquear (tudo já está acessível)
    if (godModeActive) {
        return;
    }
    
    // Atualiza a última página completada
    if (currentPageIndex > lastCompletedPage) {
        lastCompletedPage = currentPageIndex;
    }
    
    // Desbloqueia o próximo item
    const nextPageIndex = currentPageIndex + 1;
    const nextButtons = document.querySelectorAll(`.menu-item[data-page="${nextPageIndex}"]`);
    if (nextButtons.length > 0) {
        nextButtons.forEach((button) => button.classList.remove('locked'));
        console.log(`[PROGRESS] Página ${currentPageIndex} concluída. Página ${nextPageIndex} desbloqueada.`);
    }
}

function setActiveMenu(pageIndex) {
    menuButtons.forEach((button) => {
        const target = Number(button.dataset.page);
        button.classList.toggle('active', target === pageIndex);
    });
}

function showPage(pageIndex) {
    pages.forEach((page) => page.classList.toggle('active', Number(page.dataset.page) === pageIndex));
    setActiveMenu(pageIndex);
    state.lessonLocation = `page-${pageIndex}`;
    window.scrollTo({ top: 0, behavior: 'auto' });
    progressValue.textContent = `${state.scoreRaw}%`;
    
    // Show sidebar and menu toggle only when not on cover page
    const menuToggleBtn = document.querySelector('.menu-toggle');
    if (pageIndex === 0) {
        adjustSidebarForViewport(0);
        menuToggleBtn.classList.remove('visible');
    } else {
        adjustSidebarForViewport(pageIndex);
        menuToggleBtn.classList.add('visible');
    }
    
    // Initialize components for specific pages
    if (pageIndex === 3) {
        initPage2Components();
    }
    if (pageIndex === 4) {
        initPage4Components();
    }

    const activePage = getActivePage();
    if (activePage) {
        registerRevealTargets(activePage);
    }
    
    // Reset page actions visibility and update immediately
    resetPageActionsVisibility();
    requestAnimationFrame(checkScrollPosition);
    
    updateProgress();
}

function initUI() {
    menuToggle.addEventListener('click', () => {
        appShell.classList.toggle('collapsed');
    });

    submenuToggles.forEach((toggle) => {
        const submenuItems = toggle.nextElementSibling;
        toggle.addEventListener('click', () => {
            const isExpanded = toggle.classList.toggle('expanded');
            submenuItems.classList.toggle('collapsed', !isExpanded);
        });
    });

    document.getElementById('startCourse').addEventListener('click', () => {
        unlockNextPage(0);
        showPage(1);
    });
    document.querySelectorAll('[data-next]').forEach((button) => {
        button.addEventListener('click', () => {
            const nextPage = Number(button.dataset.next);
            const currentPage = Number(document.querySelector('.page.active').dataset.page);
            completePage(currentPage);
            unlockNextPage(currentPage);
            showPage(nextPage);
        });
    });
    const endCourseButton = document.getElementById('endCourseButton');
    if (endCourseButton) {
        endCourseButton.addEventListener('click', endCourse);
    }
    menuButtons.forEach((button) => {
        button.addEventListener('click', (e) => {
            // Em godMode, permite navegar livremente
            if (godModeActive) {
                showPage(Number(button.dataset.page));
                return;
            }
            
            // Sem godMode, verifica se está bloqueado
            if (button.classList.contains('locked')) {
                e.preventDefault();
                return;
            }
            showPage(Number(button.dataset.page));
        });
    });
}

function initPage2Components() {
    const quizSection = document.querySelector('.page[data-page="3"] .quiz-section');
    const quizContainer = document.getElementById('quizContainer1');

    const ensureQuizRendered = () => {
        if (!quizContainer || quizContainer.hasChildNodes()) {
            return;
        }
        const quizComponent = new QuizComponent({
            container: quizContainer,
            question: '1. Sobre nosso Código de Conduta, escolha <u>as alternativas corretas</u>:',
            options: [
                {
                    text: 'O Código de Conduta é a nossa declaração e o nosso compromisso em adotar boas práticas e nos orientarmos pelos mesmos princípios, diretrizes e regras no dia a dia.',
                    value: 'a',
                    correct: true
                },
                {
                    text: 'O canal correto para consultar o código é apenas pelo site da B3.',
                    value: 'b',
                    correct: false
                },
                {
                    text: 'Devo assinar o termo de aceite ao código, para confirmar que estou de acordo com o novo código.',
                    value: 'c',
                    correct: true
                },
                {
                    text: 'O Código de Conduta é aplicável apenas para colaboradores B3.',
                    value: 'd',
                    correct: false
                }
            ],
            onComplete: (result) => {
                console.log('Quiz completed:', result);
            }
        });
        quizComponent.render();
    };

    const showQuizSection = () => {
        if (quizSection) {
            quizSection.classList.remove('hidden-before-video');
        }
        ensureQuizRendered();
        registerRevealTargets(quizSection || document);
    };

    if (page3VideoCompleted) {
        showQuizSection();
    } else if (quizSection) {
        quizSection.classList.add('hidden-before-video');
    }

    // Initialize video component
    const videoContainer = document.getElementById('videoContainer1');
    if (videoContainer && !videoContainer.hasChildNodes()) {
        const videoComponent = new VideoComponent({
            container: videoContainer,
            videoSrc: 'assets/video/video.mp4',
            title: 'Vídeo de Introdução - Código de Conduta e Ética',
            onComplete: () => {
                console.log('Video completed');
                page3VideoCompleted = true;
                showQuizSection();
            }
        });
        videoComponent.render();
    }
}

function ensureScrollRevealObserver() {
    if (scrollRevealObserver) {
        return;
    }
    scrollRevealObserver = new IntersectionObserver((entries) => {
        entries.forEach((entry) => {
            if (!entry.isIntersecting) {
                return;
            }
            entry.target.classList.add('in-view');
            scrollRevealObserver.unobserve(entry.target);
        });
    }, {
        threshold: 0.12,
        rootMargin: '0px 0px -10% 0px'
    });
}

function registerRevealTargets(root = document) {
    ensureScrollRevealObserver();
    const scope = root instanceof Element ? root : (document.querySelector('.page.active') || document);
    const targets = scope.querySelectorAll(`
        .page-header,
        .page-body > *,
        .content-section,
        .video-section,
        .quiz-section,
        .transcription-section,
        .orientation-card,
        .quiz-option,
        .quiz-feedback,
        .content-block,
        .flashcard,
        .rise-carousel,
        .page-actions,
        .anim-on-view
    `);

    targets.forEach((target) => {
        if (target.classList.contains('in-view')) {
            return;
        }
        if (!target.classList.contains('anim-on-view')) {
            target.classList.add('reveal-on-scroll');
        }
        scrollRevealObserver.observe(target);
    });
}

function initPage4Components() {
    const contentContainer = document.getElementById('page4ContentContainer');
    if (!contentContainer) {
        return;
    }

    const quizContainer = document.getElementById('quizContainer2');
    if (quizContainer && !quizContainer.hasChildNodes()) {
        const quizComponent = new QuizComponent({
            container: quizContainer,
            question: '2. Sobre o nosso canal de denúncias, escolha <u>as alternativas corretas</u>:',
            options: [
                { text: 'Somente condutas graves são investigadas e tratadas.', value: 'a', correct: false },
                { text: 'A retaliação é coibida de forma a tornar o processo seguro ao denunciante.', value: 'b', correct: true },
                { text: 'Posso acompanhar o status da denúncia através do canal oficial.', value: 'c', correct: true },
                { text: 'Todos os envolvidos na denúncia são expostos ao final do processo de deliberação.', value: 'd', correct: false },
                { text: 'O Alô Compliance é um canal independente, que garante o anonimato do(a) denunciante no recebimento e tratamento das denúncias.', value: 'e', correct: true }
            ],
            onComplete: (result) => {
                console.log('Page 4 quiz completed:', result);
            }
        });
        quizComponent.render();
    }

    const toggleFlashcardWithDelayedBack = (card) => {
        const back = card.querySelector('.flashcard-back, .flashcard-answer');
        if (!back) {
            card.classList.toggle('revealed');
            return;
        }

        if (card.dataset.backPrepared !== '1') {
            card.dataset.backPrepared = '1';
            card.dataset.backHtml = back.innerHTML;
            card.dataset.backToken = '0';
            back.innerHTML = '';
        }

        const willReveal = !card.classList.contains('revealed');
        const token = String(Number(card.dataset.backToken || '0') + 1);
        card.dataset.backToken = token;

        if (!willReveal) {
            card.classList.remove('revealed');
            back.innerHTML = '';
            return;
        }

        card.classList.add('revealed');
        window.setTimeout(() => {
            const latestToken = card.dataset.backToken;
            const stillRevealed = card.classList.contains('revealed');
            if (latestToken !== token || !stillRevealed) {
                return;
            }
            back.innerHTML = card.dataset.backHtml || '';
        }, 600);
    };

    // Apply interactions to existing flashcards
    const flashcards = contentContainer.querySelectorAll('.flashcard');
    flashcards.forEach((card) => {
        if (card.dataset.boundFlashcardClick === '1') {
            return;
        }
        card.dataset.boundFlashcardClick = '1';
        card.setAttribute('role', 'button');
        card.setAttribute('tabindex', '0');
        card.addEventListener('click', () => {
            toggleFlashcardWithDelayedBack(card);
        });
        card.addEventListener('keydown', (event) => {
            if (event.key === 'Enter' || event.key === ' ') {
                event.preventDefault();
                toggleFlashcardWithDelayedBack(card);
            }
        });
    });
    initRiseCarousels(contentContainer);
    registerRevealTargets(contentContainer);

    // If no content exists, render the dynamic content
    if (!contentContainer.hasChildNodes()) {
        const contentBlocks = [
            {
                type: 'title',
                heading: 'Alô Compliance: pontos-chave',
                subtitle: 'Entenda como aplicar o Código de Conduta com clareza e responsabilidade.'
            },
            {
                type: 'text',
                paragraphs: [
                    'O cumprimento do Código de Conduta cria um ambiente de trabalho seguro, transparente e ético. Cada colaborador atua na construção de uma cultura de integridade.',
                    'Ao identificar riscos ou dúvidas, procure os canais oficiais de Compliance e não hesite em esclarecer situações que possam comprometer conduta ou reputação.'
                ]
            },
            {
                type: 'flashcards',
                heading: 'Perguntas rápidas',
                cards: [
                    {
                        front: 'Quando devo usar o canal de Compliance?',
                        back: 'Sempre que houver dúvida, suspeita de conflito de interesse ou conduta inadequada. A comunicação transparente protege a empresa e os colaboradores.'
                    },
                    {
                        front: 'O que fazer quando recebo uma solicitação imprópria?',
                        back: 'Não ceder à pressão e registrar a situação no canal de Compliance, além de buscar orientação imediatamente.'
                    },
                    {
                        front: 'Qual o papel do colaborador no ambiente cotidiano?',
                        back: 'Seguir as regras do Código de Conduta, agir com integridade e apoiar as decisões éticas da organização.'
                    }
                ]
            },
            {
                type: 'image_text',
                imageSrc: 'assets/etica_e_integridade.svg',
                alt: 'Boas práticas de conduta',
                heading: 'Como transformar o conhecimento em atitude',
                text: 'A melhor prática é começar com pequenas ações diárias: ser transparente em comunicações, respeitar os colegas e usar os canais corretos para relatar dúvidas ou incidentes.'
            },
            {
                type: 'carousel',
                heading: 'Resumo em etapas',
                items: [
                    {
                        title: '1. Conheça as regras',
                        description: 'Leia e entenda o Código de Conduta para saber quais comportamentos são esperados.'
                    },
                    {
                        title: '2. Observe o seu ambiente',
                        description: 'Identifique situações que possam gerar conflito de interesse ou riscos éticos.'
                    },
                    {
                        title: '3. Use o canal correto',
                        description: 'Sempre reporte dúvidas e incidentes pelos canais de Compliance disponíveis.'
                    }
                ]
            }
        ];

        const renderer = new ContentRenderer({
            container: contentContainer,
            blocks: contentBlocks
        });
        renderer.render();
        initRiseCarousels(contentContainer);
        registerRevealTargets(contentContainer);
    }
}

function initRiseCarousels(root = document) {
    const carousels = root.querySelectorAll('.rise-carousel');
    carousels.forEach((carousel) => {
        if (carousel.dataset.boundRiseCarousel === '1') {
            return;
        }
        carousel.dataset.boundRiseCarousel = '1';

        const track = carousel.querySelector('.rise-track');
        const slides = Array.from(carousel.querySelectorAll('.rise-slide'));
        const dots = Array.from(carousel.querySelectorAll('.rise-dot'));
        const prevButton = carousel.querySelector('.rise-arrow.prev');
        const nextButton = carousel.querySelector('.rise-arrow.next');

        if (!track || slides.length === 0) {
            return;
        }

        let activeIndex = 0;
        let touchStartX = 0;
        let touchEndX = 0;

        const clampIndex = (index) => Math.min(slides.length - 1, Math.max(0, index));

        const update = (index) => {
            activeIndex = clampIndex(index);
            track.style.transform = `translateX(-${activeIndex * 100}%)`;
            slides.forEach((slide, slideIndex) => {
                slide.classList.toggle('active', slideIndex === activeIndex);
            });
            dots.forEach((dot, dotIndex) => {
                dot.classList.toggle('active', dotIndex === activeIndex);
            });
            if (prevButton) {
                prevButton.disabled = activeIndex === 0;
            }
            if (nextButton) {
                nextButton.disabled = activeIndex === slides.length - 1;
            }
        };

        if (prevButton) {
            prevButton.addEventListener('click', () => {
                update(activeIndex - 1);
            });
        }

        if (nextButton) {
            nextButton.addEventListener('click', () => {
                update(activeIndex + 1);
            });
        }

        dots.forEach((dot, dotIndex) => {
            dot.addEventListener('click', () => {
                update(dotIndex);
            });
        });

        carousel.addEventListener('touchstart', (event) => {
            touchStartX = event.changedTouches[0].clientX;
            touchEndX = touchStartX;
        }, { passive: true });

        carousel.addEventListener('touchmove', (event) => {
            touchEndX = event.changedTouches[0].clientX;
        }, { passive: true });

        carousel.addEventListener('touchend', () => {
            const delta = touchStartX - touchEndX;
            if (Math.abs(delta) < 45) {
                return;
            }
            if (delta > 0) {
                update(activeIndex + 1);
            } else {
                update(activeIndex - 1);
            }
        }, { passive: true });

        update(0);
    });
}

function endCourse() {
    state.scoreRaw = '100';
    state.lessonStatus = 'completed';
    state.lessonLocation = 'page-0';
    progressValue.textContent = '100%';
    updateCourseProgressBar();
    saveState();
    if (isLMS) {
        endSession();
    }
    showPage(0);
}

function toggleGodMode() {
    godModeActive = !godModeActive;
    const allLockedButtons = document.querySelectorAll('.menu-item.locked');
    
    if (godModeActive) {
        // Ativa godMode: remove .locked de todos os botões
        allLockedButtons.forEach(btn => btn.classList.remove('locked'));
        console.log('%c[GOD MODE] ✓ Ativado - Navegação livre habilitada', 'background: #ff6b6b; color: white; padding: 8px 12px; font-weight: bold; border-radius: 4px;');
    } else {
        // Desativa godMode: adiciona .locked de volta nas páginas 1-6
        document.querySelectorAll('[data-page]').forEach(btn => {
            const pageIndex = Number(btn.dataset.page);
            if (pageIndex > 0 && pageIndex > lastCompletedPage) {
                btn.classList.add('locked');
            }
        });
        console.log('%c[GOD MODE] ✗ Desativado - Bloqueio de progressão restaurado', 'background: #4a4e4e; color: white; padding: 8px 12px; font-weight: bold; border-radius: 4px;');
    }
    
    return godModeActive ? '✓ Ativado' : '✗ Desativado';
}

// Expõe função para console
window.godMode = toggleGodMode;

console.log('%cGod Mode: Digite godMode() no console para ativar/desativar navegação livre (admin)', 'color: #ffb300; font-weight: bold;');

function resetPageActionsVisibility() {
    const activePage = document.querySelector('.page.active');
    const pageActions = activePage ? activePage.querySelector('.page-actions') : null;
    if (pageActions) {
        pageActions.classList.remove('visible');
    }
}

function checkScrollPosition() {
    const activePage = document.querySelector('.page.active');
    if (!activePage) return;
    
    const pageActions = activePage.querySelector('.page-actions');
    if (!pageActions) return;
    
    const viewportHeight = window.innerHeight;
    const pageRect = activePage.getBoundingClientRect();
    const pageBottomVisible = pageRect.bottom <= viewportHeight + 4;
    const pageActionsRect = pageActions.getBoundingClientRect();
    const scrollThreshold = viewportHeight * 0.8;

    const shouldShow = pageBottomVisible || pageActionsRect.top <= scrollThreshold;

    if (shouldShow) {
        pageActions.classList.add('visible');
    } else {
        pageActions.classList.remove('visible');
    }
}

window.addEventListener('DOMContentLoaded', () => {
    scormInit();
    initUI();
    initRiseCarousels();
    registerRevealTargets(document);
    adjustSidebarForViewport(getCurrentPageIndex());
    updateProgress();
    window.addEventListener('scroll', () => {
        updateProgress();
        checkScrollPosition();
    }, { passive: true });
    window.addEventListener('resize', () => {
        adjustSidebarForViewport(getCurrentPageIndex());
        updateProgress();
        checkScrollPosition();
    });
    window.addEventListener('beforeunload', saveState);
    window.addEventListener('unload', endSession);
});
