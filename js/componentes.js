// Componentes reutilizaveis para o curso SCORM

class VideoComponent {
    constructor(options) {
        this.container = options.container;
        this.videoSrc = options.videoSrc;
        this.title = options.title || 'Video do curso';
        this.onComplete = options.onComplete;
        this.video = null;
        this.nextButton = null;
        this.isCompleted = false;
        this.completionNotified = false;
    }

    render() {
        this.container.innerHTML = `
            <div class="video-wrapper">
                <h4 class="video-title">${this.title}</h4>
                <video controls class="course-video">
                    <source src="${this.videoSrc}" type="video/mp4">
                    Seu navegador nao suporta video.
                </video>
                <button class="next-button hidden" disabled>Proximo</button>
            </div>
        `;

        this.video = this.container.querySelector('.course-video');
        this.nextButton = this.container.querySelector('.next-button');

        this.video.addEventListener('error', () => {
            this.showVideoPlaceholder();
        });

        this.video.addEventListener('ended', () => {
            this.isCompleted = true;
            this.nextButton.classList.remove('hidden');
            this.nextButton.removeAttribute('disabled');
            this.notifyComplete();
        });

        this.nextButton.addEventListener('click', () => {
            this.notifyComplete();
        });
    }

    notifyComplete() {
        if (this.completionNotified) {
            return;
        }
        this.completionNotified = true;
        if (this.onComplete) {
            this.onComplete();
        }
    }

    showVideoPlaceholder() {
        const wrapper = this.container.querySelector('.video-wrapper');
        wrapper.innerHTML = `
            <div class="video-placeholder">
                <div class="placeholder-icon">[video]</div>
                <h4 class="video-title">${this.title}</h4>
                <p class="placeholder-text">Video em desenvolvimento. Arquivo sera adicionado em breve.</p>
                <p class="placeholder-note">Fonte: ${this.videoSrc}</p>
                <button class="next-button">Continuar</button>
            </div>
        `;

        const nextBtn = wrapper.querySelector('.next-button');
        nextBtn.addEventListener('click', () => {
            this.isCompleted = true;
            this.notifyComplete();
        });
    }

    destroy() {
        if (this.video) {
            this.video.pause();
            this.video.removeAttribute('src');
        }
    }
}

class QuizComponent {
    constructor(options) {
        this.container = options.container;
        this.question = options.question;
        this.options = options.options;
        this.onComplete = options.onComplete;
        this.selectedAnswers = new Set();
        this.submitButton = null;
    }

    render() {
        this.container.innerHTML = `
            <div class="quiz-wrapper">
                <h3 class="quiz-title">${this.question}</h3>
                <div class="quiz-media" aria-hidden="true"></div>
                <div class="quiz-options">
                    ${this.options.map((option) => `
                        <label class="quiz-option">
                            <span class="quiz-state" aria-hidden="true"></span>
                            <input type="checkbox" value="${option.value}" class="quiz-checkbox">
                            <span class="quiz-option-text">${option.text}</span>
                        </label>
                    `).join('')}
                </div>
                <button class="quiz-submit-btn" disabled>Conferir</button>
                <div class="quiz-feedback hidden"></div>
            </div>
        `;

        this.submitButton = this.container.querySelector('.quiz-submit-btn');
        const checkboxes = this.container.querySelectorAll('.quiz-checkbox');

        checkboxes.forEach((checkbox) => {
            checkbox.addEventListener('change', () => {
                if (checkbox.checked) {
                    this.selectedAnswers.add(checkbox.value);
                } else {
                    this.selectedAnswers.delete(checkbox.value);
                }
                this.submitButton.disabled = this.selectedAnswers.size === 0;
            });
        });

        this.submitButton.addEventListener('click', () => {
            this.checkAnswers();
        });
    }

    checkAnswers() {
        const correctAnswers = this.options.filter((opt) => opt.correct).map((opt) => opt.value);
        const selectedArray = Array.from(this.selectedAnswers);

        const isCorrect = selectedArray.length === correctAnswers.length
            && selectedArray.every((val) => correctAnswers.includes(val));

        const labels = this.container.querySelectorAll('.quiz-option');

        labels.forEach((label, index) => {
            const isOptionCorrect = this.options[index].correct;
            const stateIndicator = label.querySelector('.quiz-state');
            const checkbox = label.querySelector('.quiz-checkbox');

            label.classList.add('checked');
            checkbox.disabled = true;

            if (isOptionCorrect) {
                label.classList.add('option-correct');
                stateIndicator.textContent = '\u2713';
                stateIndicator.classList.add('state-correct');
            } else {
                label.classList.add('option-incorrect');
                stateIndicator.textContent = '\u2715';
                stateIndicator.classList.add('state-incorrect');
            }
        });

        this.submitButton.disabled = true;

        const feedbackDiv = this.container.querySelector('.quiz-feedback');
        feedbackDiv.classList.remove('hidden');

        let feedbackHTML = `
            <div class="quiz-result-icon ${isCorrect ? 'correct' : 'incorrect'}">${isCorrect ? '\u2713' : '\u2715'}</div>
            <p class="quiz-result-label">${isCorrect ? 'Correto' : 'Incorreto'}</p>
            <p class="feedback-subtitle">As alternativas corretas sao:</p>
            <ul class="correct-answers-list">
        `;

        this.options.forEach((opt) => {
            if (opt.correct) {
                feedbackHTML += `<li>${opt.text}</li>`;
            }
        });

        feedbackHTML += '</ul>';

        feedbackDiv.innerHTML = feedbackHTML;
        feedbackDiv.classList.add(isCorrect ? 'correct' : 'incorrect');

        if (this.onComplete) {
            this.onComplete({
                correct: isCorrect,
                selected: selectedArray,
                expected: correctAnswers
            });
        }
    }
}

class ContentRenderer {
    constructor(options) {
        this.container = options.container;
        this.blocks = options.blocks || [];
    }

    render() {
        this.container.innerHTML = this.blocks.map((block, index) => this.renderBlock(block, index)).join('');
        this.bindInteractions();
    }

    renderBlock(block, index) {
        switch (block.type) {
            case 'title':
                return `
                    <section class="content-block title-block">
                        <h3>${block.heading || ''}</h3>
                        ${block.subtitle ? `<p class="title-subtitle">${block.subtitle}</p>` : ''}
                    </section>
                `;
            case 'text':
                return `
                    <section class="content-block text-block">
                        ${block.paragraphs.map((paragraph) => `<p>${paragraph}</p>`).join('')}
                    </section>
                `;
            case 'flashcards':
                return `
                    <section class="content-block flashcards-block">
                        <h4>${block.heading || 'Flashcards'}</h4>
                        <div class="flashcard-grid">
                            ${block.cards.map((card, idx) => `
                                <article class="flashcard" data-flashcard-index="${idx}">
                                    <div class="flashcard-inner">
                                        <div class="flashcard-face flashcard-front">
                                            <h5 class="flashcard-subtitle">${card.front}</h5>
                                            <span class="flashcard-hint">Click to flip &#8635;</span>
                                        </div>
                                        <div class="flashcard-face flashcard-back">
                                            <p>${card.back}</p>
                                            <span class="flashcard-hint">Click to flip &#8635;</span>
                                        </div>
                                    </div>
                                </article>
                            `).join('')}
                        </div>
                    </section>
                `;
            case 'image_text':
                return `
                    <section class="content-block image-text-block">
                        <div class="image-box">
                            <img src="${block.imageSrc}" alt="${block.alt || ''}">
                        </div>
                        <div class="image-text-copy">
                            <h4>${block.heading || ''}</h4>
                            <p>${block.text || ''}</p>
                        </div>
                    </section>
                `;
            case 'carousel':
                return `
                    <section class="content-block carousel-block">
                        <h4>${block.heading || 'Resumo'}</h4>
                        <div class="carousel" data-carousel-index="${index}">
                            <div class="carousel-slides">
                                ${block.items.map((item, slideIndex) => `
                                    <article class="carousel-slide ${slideIndex === 0 ? 'active' : ''}">
                                        <h5>${item.title}</h5>
                                        <p>${item.description}</p>
                                    </article>
                                `).join('')}
                            </div>
                            <div class="carousel-controls">
                                <button type="button" class="carousel-control prev">Anterior</button>
                                <button type="button" class="carousel-control next">Proximo</button>
                            </div>
                            <div class="carousel-indicators">
                                ${block.items.map((_, indicatorIndex) => `
                                    <button type="button" class="carousel-indicator ${indicatorIndex === 0 ? 'active' : ''}" data-slide-index="${indicatorIndex}"></button>
                                `).join('')}
                            </div>
                        </div>
                    </section>
                `;
            default:
                return '';
        }
    }

    bindInteractions() {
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

        const flashcards = this.container.querySelectorAll('.flashcard');
        flashcards.forEach((card) => {
            card.addEventListener('click', () => {
                toggleFlashcardWithDelayedBack(card);
            });
        });

        const carousels = this.container.querySelectorAll('.carousel');
        carousels.forEach((carousel) => {
            const slides = Array.from(carousel.querySelectorAll('.carousel-slide'));
            const indicators = Array.from(carousel.querySelectorAll('.carousel-indicator'));
            const prevButton = carousel.querySelector('.carousel-control.prev');
            const nextButton = carousel.querySelector('.carousel-control.next');
            let activeIndex = 0;

            const updateCarousel = (index) => {
                activeIndex = index;
                slides.forEach((slide, slideIndex) => {
                    slide.classList.toggle('active', slideIndex === index);
                });
                indicators.forEach((indicator, indicatorIndex) => {
                    indicator.classList.toggle('active', indicatorIndex === index);
                });
                prevButton.disabled = index === 0;
                nextButton.disabled = index === slides.length - 1;
            };

            prevButton.addEventListener('click', () => {
                updateCarousel(Math.max(0, activeIndex - 1));
            });
            nextButton.addEventListener('click', () => {
                updateCarousel(Math.min(slides.length - 1, activeIndex + 1));
            });
            indicators.forEach((indicator, idx) => {
                indicator.addEventListener('click', () => {
                    updateCarousel(idx);
                });
            });
            updateCarousel(0);
        });
    }
}

function createVideoComponent(container, videoSrc, onComplete) {
    const component = new VideoComponent({
        container,
        videoSrc,
        onComplete
    });
    component.render();
    return component;
}

function createQuizComponent(container, question, options, correctAnswers, onComplete) {
    const normalizedOptions = (options || []).map((option) => ({
        ...option,
        correct: Array.isArray(correctAnswers) ? correctAnswers.includes(option.value) : !!option.correct
    }));
    const component = new QuizComponent({
        container,
        question,
        options: normalizedOptions,
        onComplete
    });
    component.render();
    return component;
}

window.VideoComponent = VideoComponent;
window.QuizComponent = QuizComponent;
window.ContentRenderer = ContentRenderer;
window.createVideoComponent = createVideoComponent;
window.createQuizComponent = createQuizComponent;
