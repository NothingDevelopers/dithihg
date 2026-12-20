console.log("dí dị em yêu ơi");
(function () {
    // 1. Chặn hàm .open() của remodal khi gọi trên #remodal-fullScreen1
    const waitJQuery = setInterval(() => {
        if (window.jQuery && window.jQuery.fn && window.jQuery.fn.remodal) {
            clearInterval(waitJQuery);
            const origRemodal = window.jQuery.fn.remodal;
            window.jQuery.fn.remodal = function (opts) {
                const instance = origRemodal.apply(this, arguments);
                if (this.attr('id') && this.attr('id').startsWith('remodal-fullScreen')) {
                    instance.open = function () {
                        $('#doLearningExam1').show();
                        return instance;
                    };
                }
                return instance;
            };
        }
    }, 10);
})();



VHV.load('Content.Form', function () {
    VHV.LMS.Learning.Courseware.Exam = class extends VHV.Content.Form {
        isAutoLoad = 0
        hasWarningLog = false
        notCountDown = false
        notSubmit = true
        checkNoticeOffline = false
        autoSaveDefault = 300000
        localData = ''
        lastUploadElement = ''
        disabledBeforeUnload = true
        inputMaxLength = 1
        checkTotalNumber = 0
        notCheckNoticeWarning = 1
        notAutoLoad = 0

        init() {
            let that = this;
            super.init();
            if (!that.callService) {
                that.callService = 'LMS.Learning.Courseware.select';
            }
            that.isAutoLoad = 0;
            if (!that.notAutoLoad) {
                that.autoLoad();
            }
            that.parameters = that.parameters || {};
            that.indexShow = 1;
            that.itemType = that.itemType || that.getFirstVal(that.parameters.type2);
            that.isExam2025 = that.isExam2025 || that.getFirstVal(that.parameters.isExam2025);
            that.isQuestionBank = that.isQuestionBank || that.getFirstVal(that.parameters.isQuestionBank);
            that.hasPrivate = that.hasPrivate || that.getFirstVal(that.parameters.hasPrivate);
            if (!that.itemType) {
                that.itemType = that.getFirstVal(that.parameters.type);
            }
            that.typeShow = that.typeShow ? parseFloat(that.typeShow) : 0;
            that.totalItem = that.totalItem ? parseFloat(that.totalItem) : 0;
            if (!that.totalItem) {
                that.totalItem = that.items ? that.items.length : 0;
            }
            if (!that.fields) {
                that.fields = [];
            }
            if (that.isPreview === '0') {
                that.isPreview = false;
            }
            if (that.isCMSPreview === '0') {
                that.isCMSPreview = false;
            }
            that.initStartEvents();
            that.setBackLinkName();
            $('#backToList' + that.coursewareId).on('click', function () {
                that.backToList();
            });
            that.enableFreeCopyPaste();
        }

        initStartEvents() {
            let that = this;
            that.$().find('.pdf-input-text').each(function () {
                that.initInput(this);
            });
            VHV.load('3rdparty/jQuery/remodal/dist/remodal.css', '3rdparty/jQuery/remodal/dist/remodal-default-theme.css');
            VHV.load('3rdparty/jQuery/remodal/dist/remodal.min.js', function () {
                $(document).on('confirmation', '.remodal', function () {
                    if (this.id === ('remodal-confirm' + that.id)) {
                        if (navigator.onLine) {
                            that.getBeforeSubmit();
                            $('#form' + that.id).submit();
                            $('#countdown' + that.id).attr('data-time', '0');
                        } else {
                            that.checkNoticeOffline = false;
                            that.noticeOffline();
                        }
                    }
                    if (this.id === ('remodal-logout' + that.id)) {
                        VHV.redirect(VHV.buildURL({ page: 'login' }));
                    }
                });
            });
            that.$().on('click', 'a.btn-submit', function () {
                that.submitExam();
            }).on('click', '.col-item-label a', function () {
                let video = $('li.item-question:visible').find('video').get(0);
                if ($('li.item-question:visible').find('video').length && video.paused === false) {
                    video.pause();
                }
                if (!$(this).hasClass('active')) {
                    that.showQuestion($(this));
                    that.indexShow = parseInt($(this).attr('title'));
                    if (that.isExam2025) {
                        let questionId = $(this).attr('data-question');
                        let questionElement = $(
                            '#form' + that.id + ' ul.question-category li[id="question' + questionId + '"]');
                        that.indexShow = parseInt(questionElement.attr('data-index'));
                    }
                }
                return false;
            }).on('click', '.examing', function () {
                if (!that.notTickQuestion) {
                    that.tickQuestion($(this));
                }
            }).on('click', '.question-category .step-button-action a', function () {
                let action = $(this).data('action');
                let video = $('li.item-question:visible').find('video').get(0);
                if ($('li.item-question:visible').find('video').length && video.paused === false) {
                    video.pause();
                }
                if (!action) {
                    return;
                }
                switch (action) {
                    case 'prev':
                        if (that.indexShow > 1) {
                            that.indexShow -= 1;
                        }
                        break;
                    case 'next':
                        if (that.indexShow < (that.totalItem + that.totalPrivateElement)) {
                            that.indexShow += 1;
                        }
                        break;
                    case 'finish':
                        that.noticeSubmitExam();
                        break;
                    default:
                        break;
                }
                if (that.indexShow) {
                    $('#form' + that.id + ' ul.question-category li[style="display: block;"]').each(function () {
                        $(this).css('display', 'none');
                    });
                    $('#form' + that.id + ' ul.question-category li[data-index="' + that.indexShow + '"]')
                        .css('display', 'block');
                    if ($('#form' + that.id + ' ul.question-category li[data-index="' + that.indexShow + '"]')
                        .data('parentId')) {
                        $('#form' + that.id + ' ul.question-category li[data-id="' + $(
                            '#form' + that.id + ' ul.question-category li[data-index="' + that.indexShow + '"]')
                            .data('parentId') + '"]').css('display', 'block');
                    }
                    that.showStepButton(that.indexShow);
                    that.showTitlePart(
                        $('#form' + that.id + ' ul.question-category li[data-index="' + that.indexShow + '"]'));
                    checkLazyLoad($('.lazyContainer'));
                }
            }).on('click', '[type="file"]', function () {
                that.lastUploadElement = $(this);
            }).on('click', '.anwser-item .choicePDFDetail input[type="radio"]', function () {
                $(this).parents('.checkCode:first').find('.choices-text').removeClass('active');
                if (this.checked) {
                    $(this).parents('.choices-text:first').addClass('active');
                }
            }).on('keydown', '.pdf-input-text', function () {
                that.initInput(this);
            }).on('keyup', '.pdf-input-text', function () {
                that.checkInputNumber(this);
            });
            if (that.itemType
                && (that.itemType === 'Courseware.Exercise')
                && !that.isPreview && !that.isCMSPreview) {
                setInterval(() => {
                    that.markElement();
                }, 500);
            }
            if (that.checkEdit()) {
                that.autoEdit();
            }
            if (that.hasCheckLogin) {
                that.checkLogin();
            }
            if (that.autoSession) {
                setInterval(function () {
                    VHV.Model(VHV.changeTail(that.callService, 'autoSession'))({});
                }, 300000);
            }
            setTimeout(function () {
                that.checkQuestionRegion();
            }, 500);
        }

        initEvents() {
            let that = this;
            super.initEvents();
            that.parameters = that.parameters || {};
            const properties = [
                'isExercise',
                'isExam2025',
                'isQuestionBank',
                'totalPrivateElement',
                'isNormal',
                'hasPrivate',
                'isExamGroup',
                'isCensor'
            ];

            properties.forEach(prop => {
                that[prop] = that[prop] || that.getFirstVal(that.parameters[prop]);
            });
            if (that.isExercise) {
                that.exerciseCountdown();
            } else {
                if (VHV.examCountDownInterval) {
                    clearInterval(VHV.examCountDownInterval);
                }
                that.countdown();
            }
            $('#loadLearnContent' + that.id).scroll(function () {
                if ($('.cke_focus').length) {
                    $('.cke_focus').blur();
                }
            });
            $(window).resize(function () {
                if ($(window).width() <= 768) {
                    $('#doLearningExam' + that.id + ' .course-content').removeClass('active');
                }
            }).resize();
            $('.toggle-left' + that.id).on('click', function () {
                let container = $(this).parents('.course-content:first');
                if ($(container).hasClass('active')) {
                    $(container).removeClass('active');
                    $(this).children('.vi').toggleClass('vi-indent vi-outdent');
                } else {
                    $(container).addClass('active');
                    $(this).children('.vi').toggleClass('vi-indent vi-outdent');
                }
                return false;
            });
            if (that.typeShow) {
                that.checkExamQuestTypeShow();
            }
        }

        getFirstVal(val) {
            return val || '';
        }

        checkExamQuestTypeShow() {
            let that = this, totalExamQuestion = 0;
            $('#form' + that.id + ' ul.question-category li.item-question').each(function (index) {
                if (index === 0 && $(this).data('elementType') === 'GroupQuestion') {
                    $('#form' + that.id + ' ul.question-category li.item-question').hide();
                    $(this).show();
                    $(this).find('li:first').show();
                }
                totalExamQuestion++;
            });
            if (totalExamQuestion <= 1) {
                $('#form' + that.id + ' ul.question-category li.step-button-action').hide();
            }
        }

        showQuestion(obj) {
            let that = this;
            that.$('.col-item-label a.active').removeClass('active');
            $(this).addClass('active');
            if (that.parameters?.isSameGroup) {
                that.showQuestionSameGroup($(obj));
            } else if (that.typeShow && that.typeShow !== '0') {
                that.showQuestionSlide($(obj));
            } else {
                that.showQuestionList($(obj));
            }
        }

        showQuestionSameGroup(obj) {
            this.$('.question-category li').not('.hide').addClass('hide');
            $('.question-category li[data-group="' + $(obj).attr('data-group') + '"]').removeClass('hide');
        }

        showQuestionSlide(obj) {
            let questionId = $(obj).attr('data-question'), that = this;
            if (questionId && that.totalItem) {
                $('#form' + that.id + ' ul.question-category li[style="display: block;"]').each(function () {
                    $(this).css('display', 'none');
                });
                let questionElement = $('#form' + that.id + ' ul.question-category li[id="question' + questionId + '"]'),
                    index = parseInt(questionElement.attr('data-index')),
                    parentIndex = questionElement.attr('data-parent-id');
                questionElement.css('display', 'block');
                if (parentIndex) {
                    $('#form' + that.id + ' ul.question-category li[id="question' + parentIndex + '"]').show();
                } else {
                    $('#form' + that.id + ' ul.question-category li[data-element-type="GroupQuestion"]').hide();
                }
                that.showStepButton(index);
                that.showTitlePart(
                    $('#form' + that.id + ' ul.question-category li[data-index="' + index + '"]'));
            }
        }

        showStepButton(index) {
            let that = this,
                prevStep = $('#form' + that.id + ' .step-button-action .prev-step'),
                nextStep = $('#form' + that.id + ' .step-button-action .next-step'),
                finishStep = $('#form' + that.id + ' .step-button-action .finish-step');
            let totalPrivateElement = 0;
            if (that.isExam2025 && (that.isNormal || that.isQuestionBank) && that.totalPrivateElement) {
                totalPrivateElement = parseInt(that.totalPrivateElement);
            }
            if (index === 1) {
                $(prevStep).css('display', 'none');
                $(nextStep).css('display', 'block');
                $(finishStep).css('display', 'none');
            } else if (index === (that.totalItem + totalPrivateElement)) {
                $(prevStep).css('display', 'block');
                $(nextStep).css('display', 'none');
                $(finishStep).css('display', 'block');
            } else {
                $(prevStep).css('display', 'block');
                $(nextStep).css('display', 'block');
                $(finishStep).css('display', 'none');
            }
        }

        showTitlePart(element) {
            let that = this, part = element.data('part'), subPart = element.data('subPart');
            if ((that.isNormal || that.isQuestionBank) && that.isExam2025) {
                if (part === undefined) {
                    part = '';
                }
                if (subPart === undefined) {
                    subPart = '';
                }
                $('#form' + that.id + ' .part-header.title-part-show').css('display', 'none');
                $('#form' + that.id + ' .part-header.title-part' + part).css('display', 'block');
                if (subPart) {
                    $('#form' + that.id + ' .part-header.title-sub-part' + subPart).css('display', 'block');
                }
                if ((parseInt(part) === 2) && !subPart) {
                    $('#form' + that.id + ' .part-header.title-sub-part').css('display', 'block');
                }
            }
        }

        showQuestionList(obj) {
            let that = this,
                topDiff = that.topDiff ? parseFloat(that.topDiff) : 100,
                elementId = $(obj).attr('href'),
                element = that.$('.question-category li' + elementId),
                scrollTop = $(element).offset().top - topDiff,
                targetDiv = that.contentScrollDiv || $(element).parents('.panel-exam-detail:first')
                    .find('.question-category');
            scrollTop += targetDiv.prop('scrollTop');
            if (typeof (scrollTop) !== 'undefined') {
                $(targetDiv).animate({
                    scrollTop: $(element)[0].offsetTop
                }, 1000);
            }
        }

        submitExam() {
            let that = this;
            if (that.isPreview && that.isPreview !== "0") {
                that.layout = VHV.changeTail(that.layout, 'result');
                that.reload();
            } else if (navigator.onLine) {
                that.noticeSubmitExam();
            } else {
                that.checkNoticeOffline = false;
                that.noticeOffline();
            }
        }

        markElement() {
            let that = this,
                questionChange = that.$('.question-category .isChange');
            if (questionChange.length) {
                let fields = {
                    courseResultId: that.courseResultId || '',
                    securityToken: that.getSecurityToken(),
                };
                questionChange.each(function () {
                    $(this).find('[name*="fields[question"]').each(function () {
                        if (($(this).attr('type') === 'radio') || ($(this).attr('type') === 'checkbox')) {
                            if ($(this).prop('checked')) {
                                fields[$(this).attr('name')] = $(this).val();
                            }
                        } else {
                            fields[$(this).attr('name')] = $(this).val();
                        }
                    });
                });
                questionChange.removeClass('isChange');
                questionChange.each(function () {
                    let questionChangeId = $(this).attr('id');
                    that.$('.checkExamingList a[href="#' + questionChangeId + '"').addClass('btn-success')
                        .removeClass('btn-default');
                });
                VHV.Model('LMS.Learning.CourseResult.markElement')(fields, function (response) {
                    if (typeof (response) === 'string') {
                        response = JSON.parse(response);
                    }
                    if (response.status === 'SUCCESS') {
                        fields = [];
                        if (response.percent) {
                            $("#coursewarePercent" + (that.objectId || '')).text(response.percent);
                        }
                    }
                });
            }
        }

        exerciseCountdown() {
            let that = this;
            VHV.exerciseInterval = setInterval(function () {
                if (that.itemType && that.itemType === 'Courseware.Exam' && that.courseResultId && !that.notChangeQuestion) {
                    that.$('.question-category li').on('click', function () {
                        if (!navigator.onLine) {
                            that.noticeOffline();
                        }
                    });
                    that.changeQuestionCategory(that.$('.question-category li'));
                }
            }, 1000);
        }

        countdown() {
            let that = this,
                countdown = $('#countdown' + that.id),
                startTime = parseInt(countdown.data('data-time')),
                lastTime = Math.round((new Date().getTime()) / 1000),
                time, currentTime, minutes, seconds, htmlCode;
            VHV.examCountDownInterval = setInterval(function () {
                lastTime += 1;
                let found = false;
                countdown.each(function () {
                    time = $(this).data('data-time');
                    if (time == null) {
                        startTime = time = parseInt($(this).attr('data-time'));
                    }
                    if (time <= 0) {
                        that.clearCountDown(time, this);
                        return;
                    }
                    currentTime = Math.round(new Date().getTime() / 1000);
                    if (Math.abs(currentTime - lastTime) > 3) {
                        currentTime = lastTime;
                    }
                    time = Math.min(time, startTime - (currentTime - lastTime) + 1);
                    minutes = Math.floor(time / 60).toString();
                    seconds = (time % 60).toString();
                    if (minutes > 99) {
                        htmlCode = '<span class="minutes"><span class="green-btn">' + minutes.substring(0, 1) + '' +
                            minutes.substring(1, 2) + '' + minutes.substring(2, 3) +
                            '</span></span><span class="space">:</span>';
                    } else if (minutes > 9) {
                        htmlCode = '<span class="minutes"><span class="green-btn">' + minutes.substring(0, 1) + '' +
                            minutes.substring(1, 2) + '</span></span><span class="space">:</span>';
                    } else {
                        htmlCode = '<span class="minutes"><span class="green-btn">0' + minutes +
                            '</span></span><span class="space">:</span>';
                    }
                    if (seconds > 9) {
                        htmlCode += '<span class="seconds"><span class="green-btn">' +
                            seconds.substring(0, 1) + seconds.substring(1, 2) + '</span></span>';
                    } else {
                        htmlCode += '<span class="seconds"><span class="green-btn">0' + seconds + '</span></span>';
                    }
                    $(this).html(htmlCode).data('data-time', time - 1);
                    $('#countdown' + that.id).attr('data-current-time', time - 1);
                    found = true;
                    if (time <= 600 && that.autoSaveDefault != 60000) {
                        that.autoSaveDefault = 60000;
                        if (that.checkEdit()) {
                            clearInterval(VHV.autoEditInterval);
                            that.autoEdit();
                        }
                    }
                    if (time <= 300 && !countdown.hasClass('warning')) {
                        countdown.addClass('warning');
                    }
                });
                if (!found) {
                    clearInterval(VHV.examCountDownInterval);
                }
                if (that.itemType
                    && that.itemType === 'Courseware.Exam'
                    && that.courseResultId
                    && !that.notChangeQuestion
                ) {
                    that.$('.question-category li').on('click', function () {
                        if (!navigator.onLine) {
                            that.noticeOffline();
                        }
                    });
                    that.changeQuestionCategory(that.$('.question-category li'));
                }
            }, 1000);
        }

        clearCountDown(time, obj) {
            let that = this;
            clearInterval(VHV.examCountDownInterval);
            clearInterval(VHV.autoEditInterval);
            $(obj).data('data-time', time - 1).html("Hết giờ");
            $('.lms-training-leaning .not-click').show();
            that.hasWarningLog = false;
            if (that.notSubmit) {
                setTimeout(function () {
                    that.getBeforeSubmit();
                    $('#form' + that.id).submit();
                    $('body').addClass('disable-doExam');
                }, 1000);
            }
        }

        changeQuestionCategory(questionCategories) {
            let that = this, questions = [];
            if (!questionCategories.length) {
                return;
            }
            if (typeof (Storage) !== "undefined" && window.localStorage[that.courseResultId]) {
                that.fields = JSON.parse(atob(window.localStorage[that.courseResultId]));
            } else {
                that.fields = {
                    id: that.courseResultId,
                    siteId: that.siteId || '',
                    'fields[isChange]': '1',
                    securityToken: that.getSecurityToken(),
                    'fields[coursewareId]': that.coursewareId || ''
                };
            }
            let indexQe = that.totalItem, elementType = '';
            if (!navigator.onLine && !that.checkNoticeOffline) {
                that.noticeOffline();
            }
            let checkQuestionAnswers = {};
            questionCategories.each(function () {
                let questionId = $(this).attr('id'), elementType = $(this).attr('data-element-type');
                checkQuestionAnswers[questionId] = 0;
                if (questionId) {
                    questions.push(questionId);
                }
                $(this).find('[name*="fields[question"]').each(function () {
                    let fieldName = $(this).attr('name'),
                        fieldType = $(this).attr('type'),
                        fieldVal = $(this).val(),
                        fieldChecked = $(this).prop('checked');
                    if ((fieldType === 'radio') || (fieldType === 'checkbox')) {
                        if (fieldChecked) {
                            that.fields[fieldName] = fieldVal;
                            checkQuestionAnswers[questionId] = 1;
                        } else if (elementType === 'MultipleChoice' || !that.fields[fieldName]) {
                            that.fields[fieldName] = '';
                        }
                    } else {
                        that.checkAnswerForTextbox(this, fieldName, questionId, fieldVal, checkQuestionAnswers);
                    }
                    if ($(this).parents('li:first').hasClass('isChange') || $(this).hasClass('write-question')
                        || $('[name*="fields[' + questionId + ']"]').next().text()
                    ) {
                        questions.push(questionId);
                    }
                });
                if ($(this).attr('data-element-type')) {
                    elementType = $(this).attr('data-element-type');
                    indexQe = $(this).attr('data-index');
                }
            });
            if (elementType === 'Choice' && parseInt(indexQe) < that.totalItem) {
                indexQe = parseInt(indexQe) + 1;
                that.$('#questionList' + that.id + ' .col-item-label a[title="' + indexQe + '"]').click();
            }
            window.localStorage.setItem(
                that.courseResultId,
                btoa(unescape(encodeURIComponent(JSON.stringify(that.fields))))
            );
            questionCategories.removeClass('isChange');
            this.changeQuestionCategoryNotSubmit(questions, checkQuestionAnswers);
        }

        changeQuestionCategoryNotSubmit(questions, checkQuestionAnswers) {
            let that = this;
            if (!that.notSubmit) {
                return;
            }
            for (let i in questions) {
                if (checkQuestionAnswers[questions[i]]) {
                    if (that.isExamPdf) {
                        $('.question-category li[id="' + questions[i] + '"]').attr('data-element', '1')
                            .data('element', 1);
                    } else {
                        that.$('.checkExamingList a[href="#' + questions[i] + '"]').parents('li:first')
                            .attr('data-element', '1').data('element', 1);
                    }
                    that.$('.checkExamingList a[href="#' + questions[i] + '"]').addClass('btn-success');
                } else {
                    if (that.isExamPdf) {
                        $('.question-category li[id="' + questions[i] + '"]').removeAttr('data-element')
                            .data('element', 0);
                    } else {
                        that.$('.checkExamingList a[href="#' + questions[i] + '"]').parents('li:first')
                            .removeAttr('data-element').data('element', 0);
                    }
                    that.$('.checkExamingList a[href="#' + questions[i] + '"]').removeClass('btn-success');
                }
            }
        }

        checkAnswerForTextbox(obj, fieldName, questionId, fieldVal, checkQuestionAnswers) {
            let that = this, checkWriteQuestionValue = 0;
            if ($(obj).hasClass('write-question')) {
                let html = $(obj).next().html();
                that.fields[fieldName] = html ? html.replace(/[\u200B-\u200D\uFEFF]/g, '')
                    .replace(/^<p>\s*<br>\s*<\/p>/g, '') : '';
                if (that.fields[fieldName] !== '') {
                    checkWriteQuestionValue = 1;
                }
                if (checkWriteQuestionValue === 0) {
                    $('[name^="fields[' + questionId.replace('question', '') + 'Files]"]')
                        .each(function () {
                            if ($(this).attr('name').indexOf('[file]') !== -1
                                && $(this).val() !== ''
                            ) {
                                checkWriteQuestionValue = 1;
                            }
                        });
                }
            } else {
                if ($(obj).hasClass('pdf-input-text')) {
                    if ($(obj).hasClass('valid')) {
                        checkWriteQuestionValue = 1;
                    }
                } else {
                    that.fields[fieldName] = fieldVal;
                }
            }
            if (((that.fields[fieldName] !== '') && fieldVal) || checkWriteQuestionValue) {
                checkQuestionAnswers[questionId] = 1;
            }
        }

        noticeSubmitExam() {
            let that = this,
                totalItem = that.totalItem || 0,
                currentTime = parseInt($('#countdown' + that.id).attr('data-current-time')),
                remodal = $('#remodal-confirm' + that.id + ''), listQuestions;

            if (that.isExamPdf) {
                listQuestions = that.$('.question-list li');
            } else {
                listQuestions = that.$('.checkExamingList li');
            }
            listQuestions.each(function () {
                if ($(this).data('element')) {
                    totalItem--;
                }
            });
            let timeCode = '';
            if (currentTime && currentTime > 0) {
                let minutes = Math.floor(currentTime / 60).toString();
                let seconds = (currentTime % 60).toString();
                timeCode = `còn ${(minutes <= 9) ? ('0' + minutes) : minutes} phút
${(seconds <= 9) ? ('0' + seconds) : seconds} giây mới hết giờ`;
            }
            if (totalItem > 0) {
                if (timeCode) {
                    remodal.find('.remodal-content').html(`<div class="mb-10 text-center">Bạn còn
 <span class="text-bold"><span class="number-notice">${totalItem}</span> câu chưa làm,</span> ${timeCode}.<br>
 Bạn có chắc chắn muốn nộp bài?</div>`);
                } else {
                    remodal.find('.remodal-content').html(`<div class="mb-10 text-center">Bạn còn
 <span class="text-bold"><span class="number-notice">${totalItem}</span> câu chưa làm</span>.
 Bạn có chắc chắn muốn nộp bài?</div>`);
                }
            } else {
                remodal.find('.remodal-content')
                    .html(`<div class="mb-10 text-center">Bạn có chắc chắn muốn nộp bài?</div>`);
            }
            remodal.find('.remodal-cancel').show();
            remodal.remodal().open();
        }

        noticeOffline(message = '') {
            let that = this, remodal = $('#remodal' + that.id + '');
            that.checkNoticeOffline = true;
            message = message || "Cảnh báo: Thiết bị của bạn có thể đang mất kết nối, vui lòng hãy kiểm tra lại mạng.";
            $('#form' + that.id).isSubmiting = false;
            remodal.find('.remodal-content')
                .html('<div class="mb-10 text-center" style="color:red;font-size:16px;">' + message + '</div>');
            if (!remodal.is(":visible")) {
                remodal.find('.remodal-cancel').hide();
                remodal.remodal().open();
            }
        }

        nl2br(str, is_xhtml) {
            if (typeof str === 'undefined' || str === null) {
                return '';
            }
            let breakTag = (is_xhtml || typeof is_xhtml === 'undefined') ? '<br />' : '<br>';
            return (str + '').replace(/([^>\r\n]?)(\r\n|\n\r|\r|\n)/g, '$1' + breakTag + '$2');
        }

        checkEdit() {
            let that = this, check = true;
            if ((that.isPreview && (that.isPreview === '1' || that.isPreview === 1))
                || (that.isCMSPreview && (that.isCMSPreview === '1' || that.isCMSPreview === 1))
                || !that.itemType || that.itemType !== 'Courseware.Exam'
            ) {
                check = false;
            }
            return check;
        }

        autoEdit() {
            let that = this, currentStorageId = that.courseResultId || '';
            VHV.autoEditInterval = setInterval(function () {
                if (typeof (Storage) !== "undefined" && window.localStorage[currentStorageId]) {
                    let object = JSON.parse(
                        decodeURIComponent(encodeURIComponent(window.atob(window.localStorage[currentStorageId]))));
                    if (VHV.LMS.actionLogs?.length) {
                        object.questLogs = JSON.stringify(VHV.LMS.actionLogs);
                    }
                    if (!that.autoSaveService && that.callService) {
                        that.autoSaveService = VHV.changeTail(that.callService, 'autoSave');
                    }
                    VHV.Model(that.autoSaveService ?? 'LMS.Learning.CourseResult.Exam.autoSave')(object, function (response) {
                        if (response) {
                            if (typeof (response) === 'string') {
                                response = JSON.parse(response);
                            }
                            if (response.status === 'SUCCESS') {
                                that.fields = [];
                                window.localStorage.removeItem(currentStorageId);
                            } else if (response.isDeleted) {
                                VHV.alert(
                                    (response.message || "Có lỗi xảy ra trong quá trình thực hiện"), {
                                        'type': 'warning',
                                        'delay': 3000
                                    });
                                VHV.redirect('403');
                            }
                        }
                    });
                }
            }, that.autoSaveDefault);
        }

        autoLoad() {
            let that = this, currentStorageId = that.courseResultId || '';
            that.isNormal = that.isNormal || (that.parameters.isNormal || '');
            that.totalPrivateElement = that.totalPrivateElement ? parseFloat(that.totalPrivateElement) : 0;
            if (typeof (Storage) !== "undefined" && window.localStorage[currentStorageId]) {
                that.localData = window.localStorage[currentStorageId];
                setTimeout(function () {
                    that.isAutoLoad = 1;
                    that.reload();
                }, 500);
            }
        }

        checkLogin() {
            let that = this, remodal = $('#remodal-logout' + that.id + '');
            setInterval(function () {
                VHV.Model('LMS.Learning.CourseResult.Exam.checkLogin')({}, function (res) {
                    if (!res) {
                        $(remodal).find('.remodal-content').html(`<div class="mb-10 text-center"
 style="color:red;font-size:16px;">Cảnh báo: Tài khoản của bạn đã bị thoát đăng nhập, vui lòng đăng nhập lại.
 Mọi thao tác tiếp theo sẽ không được hệ thống ghi nhận.</div>`);
                        if (!$(remodal).is(":visible")) {
                            $(remodal).find('.remodal-cancel').hide();
                            remodal.remodal().open();
                        }
                    }
                });
            }, 600000);
        }

        tickQuestion(obj) {
            let that = this, questionId = $(obj).attr('data-id'), checked = $(obj).prop('checked');
            if (that.isPreview) {
                $('.checkExamingList a[href="#question' + questionId + '"]')[checked ? 'addClass' : 'removeClass'](
                    'btn-warning');
            } else {
                VHV.Model(VHV.changeTail(that.callService, 'tickQuestion'))({
                    id: that.courseResultId || '',
                    questionId: questionId
                }, function (response) {
                    if (typeof (response) === 'string') {
                        response = JSON.parse(response);
                    }
                    if (response.status === 'SUCCESS') {
                        $('.checkExamingList a[href="#question' + questionId + '"]')[checked ? 'addClass' : 'removeClass'](
                            'btn-warning');
                    }
                });
            }
        }

        getSecurityToken(obj = false) {
            let that = this, securityToken = '', form = that.$('#form' + that.id);
            if (obj) {
                form = $(obj).parents('form:first');
            }
            if (form.find('input[name="securityToken"]').length) {
                securityToken = form.find('input[name="securityToken"]').val();
            }
            return securityToken;
        }

        getBeforeSubmit() {
            let that = this;
            if (VHV.LMS.actionLogs?.length) {
                $('#form' + that.id + ' [name="fields[questLogs]"]').val(JSON.stringify(VHV.LMS.actionLogs));
                VHV.LMS.actionLogs = [];
            } else {
                $('#form' + that.id + ' [name="fields[questLogs]"]').val('');
            }
        }

        getKeyCode(str) {
            return str.charCodeAt(str.length - 1);
        }

        checkKeyCodeInputNumber(kCd, isMobile) {
            return (kCd > 47 && kCd < 58)
                || (kCd >= 96 && kCd <= 105 && !isMobile);
        }

        initInputText1(element) {
            let that = this, isMobile = false;

            $(element).on('keydown', function (e) {
                let keyCode = e.keyCode || e.which;
                if (keyCode === 0 || keyCode === 229) {
                    isMobile = true;
                    keyCode = that.getKeyCode($(this).val());
                }
                if (keyCode === 8 || keyCode === 37) {
                    that.prevInput(element, keyCode);
                    return;
                }
                if (keyCode === 39 || $(this).val().length === that.inputMaxLength) {
                    that.nextInput(element, keyCode);
                }
            });

            $(element).on('input', function (e) {
                let currentValue = $(this).val();
                let isValidInput = /^[0-9-]*$/.test(currentValue);
                let keyCode = e.keyCode || e.which;

                if (isMobile && !/^[0-9-]*$/.test(currentValue)) {
                    $(this).val('');
                    return;
                }
                if (isValidInput && (e.originalEvent.inputType !== 'insertText' || e.originalEvent.isComposing != 1)) {
                    if (currentValue.length > that.inputMaxLength) {
                        $(this).val(currentValue.slice(-1));
                    }
                    if ($(this).val().length === that.inputMaxLength) {
                        that.nextInput(element, keyCode);
                    }
                    if (e.originalEvent.isComposing == 1) {
                        that.nextInput(element, keyCode, 1);
                    }
                } else {
                    $(this).val('');
                }
            });

            $(element).on('focus', function () {
                isMobile = /Mobi|Android/i.test(navigator.userAgent);
            });
        }

        initInputText2(element) {
            let isMobile = false, that = this;

            $(element).on('keydown', function (e) {
                let keyCode = e.keyCode || e.which;
                if (keyCode === 0 || keyCode === 229) {
                    isMobile = true;
                    keyCode = that.getKeyCode($(this).val());
                }
                if (keyCode === 8 || keyCode === 37) {
                    that.prevInput(element, keyCode);
                    return;
                }
                if (keyCode === 39) {
                    that.nextInput(element, keyCode);
                }
            });

            $(element).on('input', function (e) {
                let currentValue = $(this).val();
                let isValidInput = /^[0-9,]*$/.test(currentValue);
                let keyCode = e.keyCode || e.which;

                if (isMobile && !/^[0-9,]*$/.test(currentValue)) {
                    $(this).val('');
                    return;
                }
                if (isValidInput && (e.originalEvent.inputType !== 'insertText' || e.originalEvent.isComposing != 1)) {
                    if (currentValue.length > that.inputMaxLength) {
                        $(this).val(currentValue.slice(-1));
                    }
                    if ($(this).val().length === that.inputMaxLength) {
                        that.nextInput(element, keyCode);
                    }
                    if (e.originalEvent.isComposing == 1) {
                        that.nextInput(element, keyCode, 1);
                    }
                } else {
                    $(this).val('');
                }
            });

            $(element).on('focus', function () {
                isMobile = /Mobi|Android/i.test(navigator.userAgent);
            });
        }

        initInputText3(element) {
            let that = this, isMobile = false;

            $(element).on('keydown', function (e) {
                let keyCode = e.keyCode || e.which;
                if (keyCode === 0 || keyCode === 229) {
                    isMobile = true;
                    keyCode = that.getKeyCode($(this).val());
                }
                if (keyCode === 8 || keyCode === 37) {
                    that.prevInput(element, keyCode);
                    return;
                }
                if (keyCode === 39 || $(this).val().length === 1) {
                    that.nextInput(element, keyCode);
                    return;
                }
                if (this.value.length === 1 || (!isMobile && !/^\d$/.test(e.key))) {
                    e.preventDefault();
                }
            });

            $(element).on('input', function () {
                let currentValue = $(this).val();
                if (!/^\d*$/.test(currentValue)) {
                    $(this).val('');
                    return;
                }
                if (currentValue.length > that.inputMaxLength) {
                    $(this).val(currentValue.slice(-1));
                }
                if ($(this).val().length === that.inputMaxLength) {
                    that.nextInput(element);
                }
            });

            $(element).on('focus', function () {
                isMobile = /Mobi|Android/i.test(navigator.userAgent);
            });
        }

        checkInputValue(value, checkValue) {
            let ignoreValues = [',', '-', '.'];
            return !(value
                && checkValue
                && this.isAnyValueIn(value, ignoreValues)
                && this.isAnyValueIn(checkValue, ignoreValues));
        }

        isAnyValueIn(target, values) {
            for (let value of values) {
                if (target.indexOf(value) > -1) {
                    return true;
                }
            }
            return false;
        }

        initInput(element) {
            let that = this, elementCode = $(element).data('code');
            switch (elementCode) {
                case 'answerText1':
                    that.initInputText1(element);
                    break;
                case 'answerText2':
                    that.initInputText2(element);
                    break;
                case 'answerText3':
                    that.initInputText2(element);
                    break;
                case 'answerText4':
                    that.initInputText3(element);
                    break;
                default:
                    break;
            }
        }

        checkInputNumber(element) {
            let parent = $(element).parents('.choicePDFDetail:first'),
                number = '', check = true;
            parent.find('.label-input-question').each(function () {
                let inputVal = $(this).find('input').val();
                if (inputVal === ',') {
                    inputVal = '.';
                }
                number += inputVal;
                if (!$(this).find('input').val()) {
                    check = false;
                }
            });
            if (parent.next('label.error').length) {
                parent.next('label.error').remove();
            }
            if (check && !this.isNumeric(number)) {
                parent.after(
                    "<label class='error' style='white-space: normal'>Số đã nhập không đúng định dạng. Vui lòng nhập lại!</label>");
            }
        }

        isNumeric(str) {
            if (typeof str != "string") {
                return false;
            }
            return !isNaN(str) && !isNaN(parseFloat(str));
        }

        prevInput(element, keyCode) {
            let prevInput = $(element).parent().prev().children('input');
            if ((keyCode === 37 || ($(element).val().length === 0 && keyCode === 8)) && prevInput.length
                && !prevInput.attr('readonly')) {
                prevInput.focus();
            }
        }

        nextInput(element, keyCode, clearValue = false) {
            let that = this, nextInput = $(element).parent().next().children('input');
            $(element).change();
            if (($(element).val() && keyCode === 39)
                || ($(element).val().length === that.inputMaxLength)
            ) {
                setTimeout(function () {
                    if ($(element).val().length > 0) {
                        nextInput.focus();
                        if (clearValue) {
                            nextInput.val('');
                        }
                    }
                }, 100);
            }
        }

        setBackLinkName() {
            let that = this;
            that.backLinkName = 'backToList' + (that.coursewareId || '');
            let backLink = window.localStorage.getItem(that.backLinkName);
            if (!backLink || backLink == 'false') {
                backLink = window.localStorage.getItem(that.backLinkName);
                window.localStorage.setItem(that.backLinkName, (!backLink || backLink == 'false') ? document.referrer : backLink);
            }
        }

        backToList() {
            let backLink = window.localStorage.getItem(that.backLinkName);
            VHV.redirect((!backLink || backLink == 'false') ? document.referrer : backLink);
        }

        checkQuestionRegion() {
            $('.note-question-bottom').prev().css({
                'height': $('.note-question-bottom').outerHeight()
            });
        }

        enableFreeCopyPaste() {
        const allowEvent = (e) => {
            e.stopImmediatePropagation();
        };

        // Gỡ chặn copy/cut/paste/contextmenu/selectstart ở capture phase
        ["copy", "cut", "paste", "contextmenu", "selectstart"].forEach((type) => {
            document.addEventListener(type, allowEvent, true);
            window.addEventListener(type, allowEvent, true);
        });

        // Cho phép bôi đen toàn trang & panel
        const styleId = "k12-allow-select-style";
        if (!document.getElementById(styleId)) {
            const style = document.createElement("style");
            style.id = styleId;
            style.textContent = `
                *, *::before, *::after {
                    -webkit-user-select: text !important;
                    user-select: text !important;
                }
            `;
            document.head.appendChild(style);
        }
        const allowDevToolsAndF11 = (e) => {
        const isF12 = e.key === "F12" || e.keyCode === 123;
        const isDevToolsShortcut = (e.ctrlKey || e.metaKey) && e.shiftKey && ["I", "J", "C", "i", "j", "c"].includes(e.key);
        const isViewSource = (e.ctrlKey || e.metaKey) && ["U", "u"].includes(e.key);

        // Chặn script của web không cho ngăn cản F12 / DevTools
        if (isF12 || isDevToolsShortcut || isViewSource) {
            e.stopImmediatePropagation();
            return; // Để trình duyệt mở DevTools tự nhiên
        }

        // Xử lý bật/tắt Fullscreen cho F11
        if (e.key === "F11" || e.keyCode === 122) {
            e.preventDefault();
            e.stopImmediatePropagation();
            if (!document.fullscreenElement) {
                document.documentElement.requestFullscreen().catch(() => {});
            } else {
                document.exitFullscreen().catch(() => {});
            }
        }
    };
    window.addEventListener("keydown", allowDevToolsAndF11, true);
    document.addEventListener("keydown", allowDevToolsAndF11, true);
        // Tự rải chuỗi khi paste vào nhóm ô trả lời ngắn (pdf-input-text)
        document.addEventListener("paste", (e) => {
            const target = e.target;
            if (!target || !target.matches?.("input.pdf-input-text, .pdf-input-text input")) return;

            const text = (e.clipboardData || window.clipboardData)?.getData("text") || "";
            if (!text) return;

            const group = target.closest(".choicePDFDetail, .label-input-question")?.parentElement || document;
            const inputs = [...group.querySelectorAll("input.pdf-input-text, .pdf-input-text input")];
            const startIdx = inputs.indexOf(target);
            if (startIdx === -1) return;

            e.preventDefault();
            e.stopImmediatePropagation();

            const chars = text.trim().split("");
            for (let i = 0; i < chars.length && startIdx + i < inputs.length; i++) {
                const el = inputs[startIdx + i];
                el.value = chars[i];
                el.dispatchEvent(new Event("input", { bubbles: true }));
                el.dispatchEvent(new Event("change", { bubbles: true }));
            }
        }, true);
    }
    };
    VHV.LMS.Learning.Courseware.Exam.parentClass = VHV.Content.Form;
});