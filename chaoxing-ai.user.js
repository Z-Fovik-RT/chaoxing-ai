// ==UserScript==
// @name         学习通 · AI智脑Pro
// @namespace    https://github.com/Z-Fovik-RT/chaoxing-ai
// @version      1.4.13
// @description  学习通AI智脑Pro | AI+题库双引擎自动答题 | 视频音频倍速播放 | 字体解密 | 章节自动导航 | 粘贴限制绕过 | 题目一键复制 | 反检测增强 | 作业/考试全自动 | 截图OCR搜题
// @author       Z-Fovik-RT
// @homepage     https://github.com/Z-Fovik-RT/chaoxing-ai
// @supportURL   https://github.com/Z-Fovik-RT/chaoxing-ai/issues
// @icon         https://raw.githubusercontent.com/Z-Fovik-RT/chaoxing-ai/main/icon.png
// @tag          学习通
// @tag          自动答题
// @tag          刷课
// @tag          题库
// @tag          考试辅助
// @tag          模型自定义API
// @tag          AI答题
// @tag          学习辅助
// @antifeature  payment AI功能需用户自备API Key（费用自担）
// @antifeature  membership 题库功能需付费Token，由题库作者发放
// @match        *://*.chaoxing.com/*
// @match        https://*.xuexitong.com/*
// @match        *://*.edu.cn/*
// @connect      *
// @run-at       document-end
// @grant        unsafeWindow
// @grant        GM_xmlhttpRequest
// @grant        GM_setValue
// @grant        GM_getValue
// @grant        GM_addValueChangeListener
// @grant        GM_info
// @grant        GM_getResourceText
// @grant        GM_setClipboard
// @grant        GM_deleteValue
// @grant        GM_registerMenuCommand
// @grant        GM_openInTab
// @compatible    chrome ScriptCat / Tampermonkey
// @compatible    edge ScriptCat / Tampermonkey
// @compatible    firefox ScriptCat / Tampermonkey
// @require      https://scriptcat.org/lib/668/1.0/TyprMd5.js
// @require      https://registry.npmmirror.com/sweetalert2/11.1.0/files/dist/sweetalert2.all.min.js
// @require      https://registry.npmmirror.com/jquery/3.7.1/files/dist/jquery.min.js
// @require      https://registry.npmmirror.com/html2canvas-pro/2.0.4/files/dist/html2canvas-pro.min.js
// @require      https://registry.npmmirror.com/docx/8.5.0/files/build/index.umd.js
// @resource     Table https://116611.xyz/table.json
// @resource     TableTH https://tihai.oss-cn-hangzhou.aliyuncs.com/cx_table.json
// @license      MIT
// @updateURL    https://raw.githubusercontent.com/Z-Fovik-RT/chaoxing-ai/main/chaoxing-ai.user.js
// @downloadURL  https://raw.githubusercontent.com/Z-Fovik-RT/chaoxing-ai/main/chaoxing-ai.user.js
// ==/UserScript==

(function () {
    'use strict';
    var cxaiPrivateBridge = Object.create(null);
    function cxai_privateAlert(options) {
        if (typeof cxaiPrivateBridge.alert === 'function') return cxaiPrivateBridge.alert(options);
        var accepted = false;
        try { accepted = confirm((options.title || '提示') + '\n' + (options.text || '')); } catch (_) {}
        return Promise.resolve(accepted);
    }

try { (function() {
     'use strict';

// 独立模块通过同一沙箱内的私有桥接共享函数，不将付费请求能力暴露到网页。
cxaiPrivateBridge.getAnswer = cxai_getAnswer;
cxaiPrivateBridge.alert = cxaiAlert;
cxaiPrivateBridge.fontEnabled = cxai_isFontDecryptEnabled;

// 解决失去焦点暂停视频与后台检测问题
try {
    Object.defineProperty(unsafeWindow, 'onblur', {
        get: function () { return function () { }; },
        set: function () { }
    });
    document.hasFocus = function () { return true; };
    Object.defineProperty(document, 'visibilityState', {
        get: function () { return 'visible'; },
        configurable: true
    });
    Object.defineProperty(document, 'hidden', {
        get: function () { return false; },
        configurable: true
    });
} catch (e) {
    console.warn('[AI智脑Pro] 无法劫持 window.onblur / document.hasFocus', e);
}


// 普通配置兼容网页存储；凭据仅保存在脚本管理器的隔离存储中。
var localStorage = {
    _pendingSensitive: Object.create(null),
    _getPrefix: function () {
        try {
            var host = window.location.hostname;
            var matches = host.match(/([^.]+\.(?:com|net|org|edu)\.cn|[^.]+\.[^.]+)$/i);
            return (matches ? matches[0] : host) + ':';
        } catch (e) {
            return '';
        }
    },
    _isSensitive: function (key) {
        return /customProviders|api.?keys?|secret|token|password|cookie|credential|authorization/i.test(String(key));
    },
    _pageStores: function () {
        var stores = [];
        try { if (window.localStorage) stores.push(window.localStorage); } catch (_) {}
        try {
            if (typeof top !== 'undefined' && top !== window && top.localStorage && stores.indexOf(top.localStorage) === -1) stores.push(top.localStorage);
        } catch (_) {}
        return stores;
    },
    _removePageCopies: function (key) {
        this._pageStores().forEach(function (store) {
            try { store.removeItem(key); } catch (_) {}
        });
    },
    _persistSensitive: function (key, value) {
        var self = this;
        var prefixedKey = this._getPrefix() + key;
        var pending = { value: String(value), asynchronous: false };
        this._pendingSensitive[prefixedKey] = pending;
        function completed() {
            if (self._pendingSensitive[prefixedKey] === pending) delete self._pendingSensitive[prefixedKey];
            self._removePageCopies(key);
        }
        function failed() {
            if (self._pendingSensitive[prefixedKey] === pending) delete self._pendingSensitive[prefixedKey];
            console.warn('[AI智脑Pro] 凭据迁移未完成，已保留原配置');
        }
        try {
            var result = GM_setValue(prefixedKey, pending.value);
            if (result && typeof result.then === 'function') {
                pending.asynchronous = true;
                Promise.resolve(result).then(completed, failed);
            } else if (GM_getValue(prefixedKey) === pending.value) completed();
            return true;
        } catch (_) {
            failed();
            return false;
        }
    },
    getItem: function (key) {
        var prefixedKey = this._getPrefix() + key;
        var val;
        var sensitive = this._isSensitive(key);
        try { val = GM_getValue(prefixedKey); } catch (_) {}
        var pending = sensitive && this._pendingSensitive[prefixedKey];
        if (pending) {
            if (!pending.asynchronous && val === pending.value) {
                delete this._pendingSensitive[prefixedKey];
                this._removePageCopies(key);
            }
            return pending.value;
        }
        if (val !== undefined && val !== null) {
            if (sensitive) this._removePageCopies(key);
            return val;
        }
        var stores = this._pageStores();
        for (var i = 0; i < stores.length; i++) {
            try { val = stores[i].getItem(key); } catch (_) { val = null; }
            if (val !== undefined && val !== null) break;
        }
        if (val !== undefined && val !== null) {
            if (sensitive) this._persistSensitive(key, val);
            else {
                try { GM_setValue(prefixedKey, val); } catch (_) {}
            }
            return val;
        }
        return null;
    },
    setItem: function (key, value) {
        if (this._isSensitive(key)) {
            this._persistSensitive(key, value);
            return;
        }
        var prefixedKey = this._getPrefix() + key;
        try { GM_setValue(prefixedKey, String(value)); } catch (e) { console.warn('[AI智脑Pro] 配置保存失败'); }
        try { window.localStorage.setItem(key, String(value)); } catch (_) {}
    },
    removeItem: function (key) {
        delete this._pendingSensitive[this._getPrefix() + key];
        try { GM_deleteValue(this._getPrefix() + key); } catch (_) {}
        this._removePageCopies(key);
    },
    migrateSensitive: function () {
        var self = this;
        var keys = ['cxaiSetting.apiKey', 'cxaiSetting.apiKeys', 'cxaiSetting.customProviders',
            'cxaiSetting.n1ApiKey', 'cxaiSetting.bzmApiKey', 'cxaiSetting.ernieToken',
            'cxaiSetting.dxsCookie', 'cxaiSetting.dxsCookieDomains'];
        this._pageStores().forEach(function (store) {
            try {
                for (var i = 0; i < store.length; i++) {
                    var key = store.key(i);
                    if (key && key.indexOf('cxaiSetting.') === 0 && self._isSensitive(key) && keys.indexOf(key) === -1) keys.push(key);
                }
            } catch (_) {}
        });
        keys.forEach(function (key) { self.getItem(key); });
    }
};
localStorage.migrateSensitive();

/*
╔═══════════════════════════════════════════════════════════════════════╗
║  ███████╗ ███████╗  ██████╗ ██╗   ██╗ ██╗ ██╗  ██╗ ██████╗ ████████╗  ║
║  ╚══███╔╝ ██╔════╝ ██╔═══██╗██║   ██║ ██║ ██║ ██╔╝ ██╔══██╗╚══██╔══╝  ║
║    ███╔╝  █████╗   ██║   ██║██║   ██║ ██║ █████╔╝  ██████╔╝   ██║     ║
║   ███╔╝   ██╔══╝   ██║   ██║╚██╗ ██╔╝ ██║ ██╔═██╗  ██╔══██╗   ██║     ║
║  ███████╗ ██║      ╚██████╔╝ ╚████╔╝  ██║ ██║  ██╗ ██║  ██║   ██║     ║
║  ╚══════╝ ╚═╝       ╚═════╝   ╚═══╝   ╚═╝ ╚═╝  ╚═╝ ╚═╝  ╚═╝   ╚═╝     ║
║                   ⚡ Script Author: Z-Fovik-RT ⚡                    ║
╚═══════════════════════════════════════════════════════════════════════╝
*/

// ═══════════════════════════════════════════════════════════════════════════════
//  § 1. AI Provider 注册表
//  PROVIDERS 对象：AI 服务商 API 配置
// ═══════════════════════════════════════════════════════════════════════════════

// ── AI Provider 注册表 ──
var PROVIDERS = {};

// ── 脚本运行参数 ──
var cxaiCfg = {
    cxai_showBox: 1,     // 显示脚本浮窗，0为关闭，1为开启，不建议关闭

    task: 0,        // 只处理任务点任务，0为关闭，1为开启

    video: 1,       // 处理视频，0为关闭，1为开启
    audio: 1,       // 处理音频，0为关闭，1为开启
    rate: 1,        // 视频/音频倍速，默认 1（正常），可在浮窗设置中调整（1/1.25/1.5/2）
    review: 0,      // 复习模式，0为关闭，1为开启可以补挂视频时长

    work: 1,        // 测验自动处理，0为关闭，1为开启，开启将会处理测验，关闭会跳过测验
    bankTime: 2500,     // 题库答题间隔(ms)：答完「题库答案」后等待时长
    aiTime: 2500,       // AI 答题间隔(ms)：答完「AI 答案」后等待时长
    _lastAnswerIsAi: false,  // 上一次答案来源标记（决定 time 访问器返回 bankTime 还是 aiTime）
    // time 作为访问器：根据答案来源自动返回 bankTime(题库) 或 aiTime(AI)，实现题库/AI 间隔分开管理
    get time() {
        // 实时从 localStorage 读取，确保用户改输入框后立刻生效，不依赖内存变量更新时机
        if (this._lastAnswerIsAi) {
            var _ai = localStorage.getItem('cxaiSetting.aiTime');
            if (_ai !== null) return Math.min(60000, Math.round(parseFloat(_ai) * 1000));
            return this.aiTime;
        }
        var _bank = localStorage.getItem('cxaiSetting.time');
        if (_bank !== null) return Math.min(60000, Math.round(parseFloat(_bank) * 1000));
        return this.bankTime;
    },
    set time(v) { this.bankTime = v; },  // 兼容旧赋值，回落到 bankTime
    reqIntervalTime: 3, // AI 请求最小间隔(秒)（仅限流防 ban，不再影响每题停顿）。0 为不节流
    sub: 0,         // 测验自动提交，0为关闭,1为开启，当没答案时测验将不会提交，如需提交请设置force：1
    force: 0,       // 测验强制提交，0为关闭，1为开启，开启此功能将会强制提交测验（无论作答与否）
    decrypt: 1,     // 字体解密，0为关闭，1为开启，推荐开启
    redo: 0,        // 重做模式，0为关闭，1为开启，开启后不跳过已答题，重新AI作答覆盖旧答案
    fuzzyMatch: 1,  // 相似度匹配，0为关闭，1为开启，开启后当精确匹配失败时使用相似度匹配选择最接近的选项

    examTurn: 1,     // 考试自动跳转下一题，默认开启
    examTurnTime: 1,  // 考试自动跳转随机间隔(3-7s)，默认开启
    alterTitle: 1,  //修改题目,将AI回复的答案插入题目中
};



// =============== 自定义 Provider / 模型管理 ===============
// 用户可在浮窗中自行添加、编辑、删除 Provider 和模型
// 存储键: cxaiSetting.customProviders (JSON 数组)

function cxai_getCustomProviders() {
    try {
        var raw = localStorage.getItem('cxaiSetting.customProviders');
        return raw ? JSON.parse(raw) : [];
    } catch (e) { return []; }
}

function cxai_saveCustomProviders(list) {
    try { localStorage.setItem('cxaiSetting.customProviders', JSON.stringify(list)); } catch (e) { console.warn("[AI智脑Pro] 异常:", e && e.message || 'error'); }
}

function cxai_getAllProviders() {
    // 合并内置 PROVIDERS 和用户自定义 providers
    var merged = {};
    for (var k in PROVIDERS) { if (PROVIDERS.hasOwnProperty(k)) merged[k] = PROVIDERS[k]; }
    var customs = cxai_getCustomProviders();
    for (var i = 0; i < customs.length; i++) {
        var cp = customs[i];
        if (cp.id && cp.name && cp.endpoint) {
            merged[cp.id] = {
                name: cp.name,
                endpoint: cp.endpoint,
                models: (cp.models || []).slice(),
                authType: cp.authType || 'bearer',
                format: cp.format || 'openai',
                isCustom: true,
                customId: cp.id,
                apiKey: cp.apiKey || ''
            };
        }
    }
    return merged;
}

function cxai_findProviderByKey(key) {
    var all = cxai_getAllProviders();
    return all[key] || null;
}

// 生成唯一 ID
function cxai_generateId() {
    return 'custom_' + Date.now() + '_' + Math.floor(Math.random() * 10000);
}

function cxai_escapeHtml(str) {
    if (!str) return '';
    return str.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}


// =============== N1搜题（高质量题库）集成 ===============
// 注意：N1 需要 API Key，请先在面板获取

var N1_API_SERVERS = [
    { url: "https://soti.ucuc.net/api/search.php", name: "N1搜题主接口" },
    { url: "https://tk.n1t.cn/api/search.php", name: "N1搜题备用1" },
    { url: "http://tk.n1t.cn/api/search.php", name: "N1搜题备用2（HTTP）" }
];
var n1_currentServerIndex = 0;

function n1_getCurrentApiUrl() {
    return N1_API_SERVERS[n1_currentServerIndex].url;
}

function n1_getApiKey() {
    return localStorage.getItem('cxaiSetting.n1ApiKey') || '';
}

function n1_hasApiKey() {
    var key = n1_getApiKey();
    return key && key.trim() !== '';
}

// 旧 BZM 配置迁移到 N1搜题，避免用户已填的 Key 丢失
try {
    if (!localStorage.getItem('cxaiSetting.n1ApiKey')) {
        var _oldN1Key = localStorage.getItem('cxaiSetting.bzmApiKey');
        if (_oldN1Key) localStorage.setItem('cxaiSetting.n1ApiKey', _oldN1Key);
    }
    if (localStorage.getItem('cxaiSetting.n1Enabled') === null) {
        var _oldN1Enabled = localStorage.getItem('cxaiSetting.bzmEnabled');
        if (_oldN1Enabled !== null) localStorage.setItem('cxaiSetting.n1Enabled', _oldN1Enabled);
    }
} catch (_e) {}

// N1搜题选项清理
function n1_cleanOptionText(text) {
    if (!text) return text;
    var cleaned = text.replace(/<[^>]*>/g, '');
    cleaned = cleaned.replace(/^[A-Z][\s]*[.、．）)\s]+/, '');
    cleaned = cleaned.replace(/^\([A-Z]\)[\s]*/, '');
    cleaned = cleaned.replace(/^（[A-Z]）[\s]*/, '');
    cleaned = cleaned.replace(/^[:\s\-_]+/, '');
    return cleaned.trim();
}

// N1搜题字符串清理
function n1_tidyString(s) {
    if (!s) return null;
    var cleaned = s.replace(/<(?!img).*?>/g, "").replace(/^【.*?】\s*/, '').replace(/\s*（\d+\.\d+分）$/, '').trim().replace(/&nbsp;/g, '');
    return n1_cleanOptionText(cleaned);
}

function n1_tidyQuestion(s) {
    if (!s) return null;
    var cleaned = s.replace(/<(?!img).*?>/g, "").replace(/^【.*?】\s*/, '').replace(/\s*（\d+\.\d+分）$/, '').replace(/^\d+[.、]/, '').trim();
    return n1_cleanOptionText(cleaned);
}

function n1_normalizeForCompare(text) {
    if (!text) return '';
    return text.toUpperCase().replace(/[^\u4e00-\u9fa5A-Z0-9]/g, '').trim();
}

function n1_splitAnswer(answer) {
    if (!answer) return [];
    var parts = answer.split(/[#]+/).map(function(a) { return a.trim(); }).filter(function(a) { return a !== ''; });
    if (parts.length === 0 && answer.trim() !== '') return [answer.trim()];
    return parts;
}

// =============== N1搜题答案处理 ===============
// 单选题/多选题/判断题/填空题/简答题 的匹配逻辑与 N1 原版保持一致
function cxai_matchBankChoiceAnswers(answerList, optionsArr, type) {
    if (!Array.isArray(answerList) || !answerList.length || !Array.isArray(optionsArr) || !optionsArr.length) return null;
    var matched = [];
    for (var i = 0; i < answerList.length; i++) {
        var answer = answerList[i], indices;
        if (typeof answer === 'number') {
            if (!Number.isInteger(answer) || answer < 0 || answer >= optionsArr.length) return null;
            indices = [answer];
        } else {
            if (typeof answer !== 'string' || !answer.trim()) return null;
            if (type === 1) indices = cxaiFindMultipleIndices(optionsArr, answer);
            else {
                var idx = cxaiFindAnswerIndex(optionsArr, answer);
                indices = idx >= 0 ? [idx] : [];
            }
        }
        if (!indices.length) return null;
        indices.forEach(function (idx) { if (matched.indexOf(idx) === -1) matched.push(idx); });
    }
    return type === 1 ? matched : matched.length === 1 ? matched[0] : null;
}

function cxaiProcessN1Answer(answerList, optionsArr, type) {
    if (!Array.isArray(answerList) || !answerList.length) return null;
    if (type === 2 || type === 4) return answerList.map(function (answer) { return String(answer); }).join('\n');
    if (type === 3) {
        var value = answerList[0];
        var judge = typeof value === 'number' ? value === 0 ? 'true' : value === 1 ? 'false' : null : cxai_parseJudgeAnswer(value);
        return judge === null ? null : judge === 'true' ? '正确' : '错误';
    }
    return cxai_matchBankChoiceAnswers(answerList, optionsArr, type);
}

// N1搜题查询函数
function cxaiQueryN1Tiku(questionText, options, type, sendRequest) {
    // N1 内部无需操作外层全局超时定时器，定义空函数避免 ReferenceError
    var _clearBankTimer = function() {};
    return new Promise(function(resolve) {
        var apiKey = n1_getApiKey();
        if (!apiKey || apiKey.trim() === '') {
            console.log('[AI智脑Pro-N1搜题] 未配置 API Key，跳过');
            return resolve(null);
        }
        
        var typeMap = {0:'单选题',1:'多选题',2:'填空题',3:'判断题',4:'简答题'};
        var typeText = typeMap[type] || '单选题';
        
        // 清理题目和选项
        var cleanQuestion = n1_tidyQuestion(questionText) || questionText;
        var cleanOptions = [];
        if (options && options.length > 0) {
            for (var i = 0; i < options.length; i++) {
                cleanOptions.push(n1_tidyString(options[i]) || options[i]);
            }
        }

        var lastN1Error = null;

        function tryServer(index) {
            if (index >= N1_API_SERVERS.length) {
                console.warn('[AI智脑Pro-N1搜题] 所有接口均失败: ' + (lastN1Error || '无返回'));
                try {
                    if (typeof cxai_logger === 'function') cxai_logger('N1搜题请求失败：' + (lastN1Error || '无返回'), 'orange');
                } catch (_e) {}
                _clearBankTimer();
                return resolve(null);
            }
            var apiUrl = N1_API_SERVERS[index].url;
            var formData = 'question=' + encodeURIComponent(cleanQuestion) + '&key=' + encodeURIComponent(apiKey) + '&type=' + encodeURIComponent(typeText);
            if (cleanOptions.length > 0) {
                formData += '&options=' + encodeURIComponent(JSON.stringify(cleanOptions));
            }
            
            console.log('[AI智脑Pro-N1搜题] 请求接口' + (index + 1) + ':', apiUrl);
            (sendRequest || GM_xmlhttpRequest)({
                method: 'POST',
                url: apiUrl,
                headers: {'Content-Type': 'application/x-www-form-urlencoded'},
                data: formData,
                timeout: 15000,
                onload: function(xhr) {
                    try {
                        var res = JSON.parse(xhr.responseText);
                        
                        if (res.code === 1 || res.code == 400) {
                            var answerData = null;
                            if (Array.isArray(res.data) && res.data.length > 0) {
                                if (typeof res.data[0] === 'string') {
                                    answerData = res.data;
                                } else if (res.data[0].answer) {
                                    answerData = res.data[0].answer;
                                } else if (res.data[0].question && res.data[0].question !== "抱歉无答案") {
                                    answerData = res.data[0].question;
                                }
                            } else if (typeof res.data === 'string') {
                                answerData = res.data;
                            } else if (res.data && typeof res.data === 'object' && res.data.answer) {
                                answerData = res.data.answer;
                            }

                            if (Array.isArray(answerData)) {
                                answerData = answerData.join('#');
                            }

                            if (answerData && answerData !== "抱歉无答案" && String(answerData).indexOf("无答案") === -1) {
                                _clearBankTimer();
                                n1_currentServerIndex = index;
                                return resolve([String(answerData)]);
                            }
                        }
                        if (res.code === 1 || res.code == 400) {
                            lastN1Error = '题库无有效答案';
                        } else {
                            lastN1Error = res.message || res.msg || ('code=' + (res.code !== undefined ? res.code : 'unknown'));
                        }
                        // 当前接口无答案，尝试下一个
                        tryServer(index + 1);
                    } catch(e) {
                        console.warn('[AI智脑Pro-N1搜题] 解析失败:', e.message);
                        _clearBankTimer();
                        tryServer(index + 1);
                    }
                },
                onerror: function() {
                    console.warn('[AI智脑Pro-N1搜题] 接口' + (index + 1) + '网络错误');
                    _clearBankTimer();
                    tryServer(index + 1);
                },
                ontimeout: function() {
                    console.warn('[AI智脑Pro-N1搜题] 接口' + (index + 1) + '超时');
                    _clearBankTimer();
                    tryServer(index + 1);
                }
            }, function () { resolve(null); });
        }
        tryServer(0);
    });
}


// ═══════════════════════════════════════════════════════════════════════════════
//  § 2. AI 请求 & 响应处理
//  构建请求体、解析响应、ERNIE Token、Provider 配置读取、自适应参数
// ═══════════════════════════════════════════════════════════════════════════════

// 辅助函数：将答案（可能是数字索引）转换为显示文本
// 参数：answer - 答案字符串，optionsArr - 选项数组
// 返回：显示用的文本
function cxaiGetDisplayAnswer(answer, optionsArr) {
    if (!answer) return answer;

    // 防止AI回显题目文本：如果答案与当前题目相同或以题目开头，说明AI在复述题目而非作答
    if (cxai_currentQuestionMeta && cxai_currentQuestionMeta.questionText) {
        var _ans = String(answer).trim();
        var _q = cxai_currentQuestionMeta.questionText.trim();
        if (_q.length > 5 && (_ans === _q || _ans.indexOf(_q) === 0)) {
            return '[⚠️ AI回显了题目，已跳过]';
        }
        // 增强：检查答案是否包含题目中的连续长片段（部分回显）
        if (_q.length > 15 && _ans.length > 10) {
            for (var _qi = 0; _qi <= _q.length - 15; _qi += 5) {
                if (_ans.indexOf(_q.substring(_qi, _qi + 15)) !== -1) {
                    return '[⚠️ AI回显了题目片段，已跳过]';
                }
            }
        }
    }

    if (!optionsArr || optionsArr.length === 0) return answer;

    // 单个数字索引
    if (/^\d+$/.test(answer)) {
        var numIdx = parseInt(answer, 10);
        if (numIdx >= 0 && numIdx < optionsArr.length) {
            return optionsArr[numIdx] + ' (选项' + (numIdx + 1) + ')';
        }
    }

    // 多个数字索引用 | 分隔（多选题）
    if (/^\d+(\|\d+)*$/.test(answer)) {
        var indices = answer.split('|').map(function(s) { return parseInt(s, 10); });
        var parts = indices.map(function(idx) {
            return (idx >= 0 && idx < optionsArr.length) ? optionsArr[idx] : String(idx);
        });
        return parts.join(' | ');
    }

    return answer;
}


// 智能补全接口地址：中转站用户常填基址(https://xxx.com)或带 /v1，
// 而脚本需要完整 /chat/completions 路径。这里自动补全，避免 404。
function cxaiNormalizeEndpoint(ep) {
    if (!ep) return ep;
    ep = String(ep).trim().replace(/\/+$/, '');
    if (!ep) return ep;
    // 已经是 chat/completions / completions 结尾，直接用
    if (/chat\/completions$/i.test(ep) || /completions$/i.test(ep)) return ep;
    // 已含 /v1 段（如 https://xxx.com/v1 或 https://xxx.com/api/v1）
    if (/\/v1(\/|$)/i.test(ep)) return ep + '/chat/completions';
    // 否则按 OpenAI 兼容补全
    return ep + '/v1/chat/completions';
}

function cxaiBuildRequest(format, userMsg, opts) {
    // 统一使用 OpenAI 兼容格式（用户自定义接口均为 OpenAI 兼容）
    var _prompt = opts.rawMode ? CXAI_RAW_PROMPT : CXAI_SYSTEM_PROMPT;
    return JSON.stringify({
        model: opts.model,
        messages: [
            { role: 'system', content: _prompt },
            { role: 'user', content: opts.imageData ? (function () {
                if (!/^data:image\/(?:png|jpeg|webp);base64,[A-Za-z0-9+/=\s]+$/.test(String(opts.imageData)) || opts.imageData.length > 4 * 1024 * 1024) {
                    throw new Error('题目图片输入无效');
                }
                return [{ type: 'text', text: String(userMsg || '请根据当前题目图片作答，并遵守答案格式。') },
                    { type: 'image_url', image_url: { url: opts.imageData, detail: 'auto' } }];
            })() : userMsg },
        ],
        temperature: opts.temperature,
        max_tokens: opts.rawMode ? Math.max(opts.maxTokens, 4096) : opts.maxTokens,
        top_p: opts.topP || 1,
    });
}

function cxaiParseResponse(format, raw) {
    if (raw.error) {
        var msg = raw.error.message || raw.error.msg || JSON.stringify(raw.error);
        throw new Error('API错误: ' + msg);
    }
    var result;
    // 统一使用 OpenAI 兼容格式解析
    if (!raw.choices || !raw.choices[0] || !raw.choices[0].message) {
        throw new Error('响应格式异常: ' + JSON.stringify(raw).slice(0, 200));
    }
    result = raw.choices[0].message.content || '';
    if (!result.trim() && raw.choices[0].message.reasoning_content) {
        var reasoning = raw.choices[0].message.reasoning_content.trim();
        var patterns = [/答案[是为：:]\s*(.+)/, /选\s*([A-Da-d]+)/, /正确[的]?[选答][项案]?[是为：:]\s*(.+)/, /[因此所以][，,]?\s*(.+)$/m];
        for (var i = 0; i < patterns.length; i++) {
            var m = reasoning.match(patterns[i]);
            if (m && m[1].trim().length > 0) { result = m[1].trim(); break; }
        }
        if (!result.trim()) {
            var lines = reasoning.split('\n').filter(function (l) { return l.trim(); });
            if (lines.length > 0) result = lines[lines.length - 1].trim();
        }
    }
    if (!result || (typeof result === 'string' && result.trim().length === 0)) {
        throw new Error('API返回空答案');
    }
    return result;
}


function cxaiGetERNIEToken(apiKey, secretKey) {
    return new Promise(function (resolve, reject) {
        var cached = null;
        try { cached = JSON.parse(localStorage.getItem('cxaiSetting.ernieToken') || 'null'); } catch (e) { /* empty */ }
        if (cached && cached.expiresAt > Date.now()) return resolve(cached.accessToken);
        if (!apiKey || !secretKey) return reject(new Error('ERNIE需要API Key和Secret Key'));
        GM_xmlhttpRequest({
            method: 'POST',
            url: 'https://aip.baidubce.com/oauth/2.0/token?grant_type=client_credentials&client_id=' + apiKey + '&client_secret=' + secretKey,
            headers: { 'Content-Type': 'application/json' },
            data: '',
            timeout: 15000,
            onload: function (xhr) {
                try {
                    var data = JSON.parse(xhr.responseText);
                    if (data.access_token) {
                        localStorage.setItem('cxaiSetting.ernieToken', JSON.stringify({
                            accessToken: data.access_token,
                            expiresAt: Date.now() + (data.expires_in - 86400) * 1000,
                        }));
                        resolve(data.access_token);
                    } else {
                        reject(new Error('ERNIE token获取失败: ' + JSON.stringify(data).slice(0, 200)));
                    }
                } catch (e) { reject(e); }
            },
            onerror: function () { reject(new Error('ERNIE token请求失败')); },
            ontimeout: function () { reject(new Error('ERNIE token请求超时')); },
        });
    });
}


function cxaiGetProviderConfig() {
    // 从用户自定义列表中读取当前选中的 Provider
    var providerKey = localStorage.getItem('cxaiSetting.provider') || '';
    var provider = cxai_findProviderByKey(providerKey);
    
    // 获取启用模型列表，用于过滤
    var enabledModels = cxai_getEnabledModels();
    if (!enabledModels.length) return { key: '', provider: null, apiKey: '', model: '' };
    
    // 辅助：检查 provider+model 是否启用
    function isEnabled(pKey, mName) {
        return enabledModels.indexOf(pKey + ':' + mName) !== -1;
    }
    
    // 辅助：找第一个有启用模型的 provider
    function findFirstEnabled(allProviders) {
        for (var k in allProviders) {
            if (!allProviders.hasOwnProperty(k)) continue;
            if (!allProviders[k].models) continue;
            for (var m = 0; m < allProviders[k].models.length; m++) {
                if (isEnabled(k, allProviders[k].models[m])) {
                    return { key: k, provider: allProviders[k], model: allProviders[k].models[m] };
                }
            }
        }
        return null;
    }
    
    if (!provider) {
        // 如果没有选中的，尝试找第一个可用的
        var all = cxai_getAllProviders();
        var found = findFirstEnabled(all);
        if (!found) return { key: '', provider: null, apiKey: '', model: '' };
        providerKey = found.key;
        provider = found.provider;
        localStorage.setItem('cxaiSetting.provider', providerKey);
        localStorage.setItem('cxaiSetting.model', found.model);
        var apiKey2 = '';
        try {
            var _keys2 = JSON.parse(localStorage.getItem('cxaiSetting.apiKeys') || '{}');
            apiKey2 = _keys2[providerKey] || '';
        } catch (e) { apiKey2 = localStorage.getItem('cxaiSetting.apiKey') || ''; }
        if (!apiKey2 && provider.isCustom && provider.apiKey) apiKey2 = provider.apiKey;
        return { key: providerKey, provider: provider, apiKey: apiKey2, model: found.model };
    }
    
    // 优先从分 Provider 存储读取 API Key，回退旧版单一 key
    var apiKey = '';
    try {
        var _keys = JSON.parse(localStorage.getItem('cxaiSetting.apiKeys') || '{}');
        apiKey = _keys[providerKey] || '';
    } catch (e) { apiKey = localStorage.getItem('cxaiSetting.apiKey') || ''; }
    // 自定义 Provider 可能自带 apiKey
    if (!apiKey && provider.isCustom && provider.apiKey) { apiKey = provider.apiKey; }
    var model = localStorage.getItem('cxaiSetting.model') || (provider.models && provider.models[0]) || '';
    
    // 如果当前模型未启用，找第一个启用的模型
    if (model && !isEnabled(providerKey, model)) {
        for (var i = 0; i < provider.models.length; i++) {
            if (isEnabled(providerKey, provider.models[i])) {
                model = provider.models[i];
                localStorage.setItem('cxaiSetting.model', model);
                break;
            }
        }
    }
    
    // 如果当前 provider 没有启用模型，切换到第一个有启用模型的 provider
    if (provider.models) {
        var anyEnabled = false;
        for (var j = 0; j < provider.models.length; j++) {
            if (isEnabled(providerKey, provider.models[j])) { anyEnabled = true; break; }
        }
        if (!anyEnabled) {
            var all2 = cxai_getAllProviders();
            var found2 = findFirstEnabled(all2);
            if (found2) {
                providerKey = found2.key;
                provider = found2.provider;
                localStorage.setItem('cxaiSetting.provider', providerKey);
                localStorage.setItem('cxaiSetting.model', found2.model);
                var apiKey3 = '';
                try {
                    var _keys3 = JSON.parse(localStorage.getItem('cxaiSetting.apiKeys') || '{}');
                    apiKey3 = _keys3[providerKey] || '';
                } catch (e) { apiKey3 = localStorage.getItem('cxaiSetting.apiKey') || ''; }
                if (!apiKey3 && provider.isCustom && provider.apiKey) apiKey3 = provider.apiKey;
                return { key: providerKey, provider: provider, apiKey: apiKey3, model: found2.model };
            }
        }
    }
    
    return { key: providerKey, provider: provider, apiKey: apiKey, model: model };
}

// 检查模型是否在启用列表中（未配置时默认全部启用）
function cxai_isModelEnabled(providerId, modelName) {
    return cxai_getEnabledModels().indexOf(providerId + ':' + modelName) !== -1;
}

// 获取所有启用的模型标识
function cxai_getEnabledModels() {
    try {
        var raw = localStorage.getItem('cxaiSetting.enabledModels');
        if (raw !== null) {
            var saved = JSON.parse(raw);
            return Array.isArray(saved) ? saved.filter(function (key) { return typeof key === 'string'; }) : [];
        }
    } catch (e) { return []; }
    var all = cxai_getAllProviders(), enabled = [];
    Object.keys(all).forEach(function (key) {
        (all[key].models || []).forEach(function (model) { enabled.push(key + ':' + model); });
    });
    return enabled;
}
function cxai_setEnabledModels(list) {
    try { localStorage.setItem('cxaiSetting.enabledModels', JSON.stringify(list)); } catch (e) { console.warn("[AI智脑Pro] 异常:", e && e.message || 'error'); }
}

// 设置模型启用状态
function cxai_setModelEnabled(providerId, modelName, enabled) {
    try {
        var list = cxai_getEnabledModels();
        var key = providerId + ':' + modelName;
        if (enabled) {
            if (list.indexOf(key) === -1) list.push(key);
        } else {
            list = list.filter(function(k) { return k !== key; });
        }
        localStorage.setItem('cxaiSetting.enabledModels', JSON.stringify(list));
        // 同步到 modelPriority：启用时自动追加到优先级列表末尾
        if (enabled) {
            var _p = cxai_getModelPriority();
            if (_p.indexOf(key) === -1) {
                _p.push(key);
                cxai_setModelPriority(_p);
            }
        }
    } catch (e) { console.warn("[AI智脑Pro] 异常:", e && e.message || 'error'); }
}

// 获取模型优先级列表（数组，越靠前优先级越高）
function cxai_getModelPriority() {
    try {
        var raw = localStorage.getItem('cxaiSetting.modelPriority');
        if (raw) {
            var arr = JSON.parse(raw);
            if (Array.isArray(arr) && arr.length > 0) return arr;
        }
    } catch (e) { console.warn("[AI智脑Pro] 异常:", e && e.message || 'error'); }
    // 未配置时默认返回空数组，表示按当前选中模型单一执行
    return [];
}

// 设置模型优先级列表
function cxai_setModelPriority(list) {
    try {
        localStorage.setItem('cxaiSetting.modelPriority', JSON.stringify(list));
    } catch (e) { console.warn("[AI智脑Pro] 异常:", e && e.message || 'error'); }
}

// 把 providerId:modelName 格式化为 "Provider名称 / 模型名"
function cxai_formatModelKey(key) {
    if (!key || typeof key !== 'string') return '';
    var colon = key.indexOf(':');
    if (colon < 1) return cxai_escapeHtml(key);
    var pKey = key.slice(0, colon), mName = key.slice(colon + 1);
    var all = cxai_getAllProviders ? cxai_getAllProviders() : {};
    var provider = all[pKey];
    var pName = provider ? (provider.name || pKey) : pKey;
    return cxai_escapeHtml(pName) + ' / ' + cxai_escapeHtml(mName);
}

// 把当前选中的 provider/model 同步到优先级列表第一位
function cxai_syncCurrentModelToPriority() {
    var priority = cxai_getModelPriority();
    if (priority.length === 0) return;
    var first = priority[0];
    var colon = first.indexOf(':');
    if (colon < 1) return;
    var pKey = first.slice(0, colon), mName = first.slice(colon + 1);
    var all = cxai_getAllProviders();
    if (!all[pKey] || (all[pKey].models || []).indexOf(mName) === -1 || !cxai_isModelEnabled(pKey, mName)) return;
    localStorage.setItem('cxaiSetting.provider', pKey);
    localStorage.setItem('cxaiSetting.model', mName);
}

// 根据当前 provider+model 和优先级列表，构建重试顺序
function cxai_buildRetrySequence(providerKey, modelName) {
    var priority = cxai_getModelPriority();
    var providers = cxai_getAllProviders();
    var seq = [], seen = {};
    function add(key, model) {
        var provider = providers[key];
        var id = key + ':' + model;
        if (!provider || !model || seen[id] || !cxai_isModelEnabled(key, model)) return;
        if (Array.isArray(provider.models) && provider.models.indexOf(model) === -1) return;
        seen[id] = true;
        seq.push({ key: key, model: model });
    }
    add(providerKey, modelName);
    for (var i = 0; i < priority.length; i++) {
        var value = String(priority[i]);
        var colon = value.indexOf(':');
        if (colon > 0) add(value.slice(0, colon), value.slice(colon + 1));
    }
    return seq;
}

function cxaiGetModelParams(questionType) {
    var preciseTypes = [0, 1, 2, 3]; // 单选/多选/填空/判断 需要低温度精确回答
    if (preciseTypes.indexOf(questionType) !== -1) {
        return { temperature: 0.1, maxTokens: 1024, topP: 0.1 };
    }
    // 写作/翻译/简答等长文本题型，增大 token 上限防止截断
    return { temperature: 0.5, maxTokens: 4096, topP: 0.8 };
}


var CXAI_SYSTEM_PROMPT = `你是一个答题助手，遵守当前题目提供的 answer_format，只输出答案，不要解释或题号。
单选题：只回复一个大写选项字母，例如 B。
多选题：只回复大写选项字母，用 | 分隔，例如 A|C|D，不要夹杂说明。
填空题：按所有空的顺序返回 JSON 字符串数组，例如 ["甲","乙"]；一个空也返回单元素数组。每项保留原有标点，不拼接、不复制答案凑数。
判断题：只回复“正确”或“错误”；无法确定时返回“暂无答案”，不要猜测。
简答题、论述题：完整回答题目要求，不要省略必要步骤。
编程题：返回完整代码，保留缩进和换行，不使用 Markdown 围栏。
无法可靠作答时返回“暂无答案”。`;

var CXAI_RAW_PROMPT = `你是一个专业的题目解析助手。请详细解答用户给出的题目，包含：题目分析、关键知识点、推导过程、最终答案。

单选题：先给出详细解析，最后一行单独写"答案：X"（X为选项字母）
多选题：先给出详细解析，最后一行单独写"答案：A,B,C"
填空题：先给出详细解析，最后一行单独写"答案：xxx"
判断题：先给出详细解析，最后一行单独写"答案：A"（正确）或"答案：B"（错误）
简答题：直接给出完整答案

要求：解析必须详尽（至少200字），涉及定义/原理/公式推导，可以使用分点和列表。`;


// ═══════════════════════════════════════════════════════════════════════════════
//  § 3. 全局变量 & 早期初始化
//  快捷引用、全局状态、颜色映射、页面路由分发
// ═══════════════════════════════════════════════════════════════════════════════

var cxai_w = unsafeWindow,
    _l = location,
    _d = (typeof unsafeWindow !== 'undefined' && unsafeWindow.document) ? unsafeWindow.document : document,
    $ = cxai_w.jQuery || top.jQuery,
    md5 = md5 || window.md5,
    UE = cxai_w.UE,
    Swal = Swal || window.Swal;

var cxai_mlist, _defaults, _domList, $subBtn, $saveBtn, $frame_c, $okBtn;
var _cxaiInitPending = false; // 标记是否有正在进行的章节页初始化等待，避免自动初始化与恢复逻辑重复触发
var cxai_currentQuestionMeta = null;
var _cxaiQuestionReview = new Map();
var _cxaiQuestionReviewSection = null;
// AI 搜题请求节流：记录下一次可发起请求的时间戳（ms），由 cxai_getAnswer 内部维护
var _cxaiNextAiAllowedAt = 0;
// 恢复任务时用的防抖定时器
var _cxaiResumeTimer = null;
// ==================== 复制题目功能模块 ====================
(function cxaiInitCopyAllQuestions() {
    var _copyModalPaths = ['/mycourse/', '/course/', '/knowledge/', '/multimedia/', '/video/', '/work/', '/exam/', '/ztnodedetailcontroller/', '/read/', '/mooc1/', '/mooc2/', '/mooc-ans/'];
    function _isCopyModalPage() {
        return _copyModalPaths.some(function(p) { return location.pathname.indexOf(p) !== -1; });
    }
    if (!_isCopyModalPage()) {
        try {
            var oldOverlay = top.document.getElementById('cxai-copy-modal-overlay');
            if (oldOverlay) oldOverlay.remove();
        } catch (_) {}
        return;
    }
    function _ensureOverlay() {
        try {
            if (top.document.getElementById('cxai-copy-modal-overlay')) return;
        } catch (_) {}
        var modalHtml = '<div id="cxai-copy-modal-overlay" style="position:fixed;top:0;left:0;width:100%;height:100%;background:rgba(0,0,0,.6);display:none;justify-content:center;align-items:center;z-index:100000;">'
            + '<div id="cxai-copy-modal-content" style="background:#1e1e2e;padding:24px;border-radius:12px;box-shadow:0 8px 32px rgba(0,0,0,.4);width:80%;max-width:850px;max-height:90%;display:flex;flex-direction:column;border:1px solid rgba(255,255,255,.1);">'
            + '<h3 style="margin:0 0 16px;color:rgba(210,216,234,.95);font-size:15px;font-weight:600;">全部题目预览与编辑</h3>'
            + '<div id="cxai-copy-modal-view" style="width:100%;flex-grow:1;min-height:400px;height:500px;overflow-y:auto;border:1px solid rgba(255,255,255,.1);border-radius:8px;padding:12px;font-size:13px;line-height:1.6;box-sizing:border-box;background:#11111b;color:rgba(210,216,234,.90);white-space:pre-wrap;"></div>'
            + '<textarea id="cxai-copy-modal-textarea" style="display:none;"></textarea>'
            + '<div id="cxai-copy-modal-footer" style="display:flex;justify-content:flex-end;gap:10px;margin-top:16px;">'
            + '<button id="cxai-copy-modal-cancel" type="button" style="padding:7px 16px;border:1px solid rgba(255,255,255,.1);border-radius:8px;background:transparent;cursor:pointer;font-size:12px;color:rgba(180,186,206,.7);">取消</button>'
            + '<button id="cxai-copy-modal-copy-plain" type="button" style="padding:7px 16px;border:none;border-radius:8px;background:linear-gradient(135deg,rgba(94,234,212,.25),rgba(165,180,252,.25));color:rgba(225,228,240,.95);cursor:pointer;font-size:12px;font-weight:500;" title="复制纯文本��可粘贴到AI聊天框">📋 复制纯文本（AI）</button>'
            + '<button id="cxai-copy-modal-copy-html" type="button" style="padding:7px 16px;border:none;border-radius:8px;background:linear-gradient(135deg,rgba(245,210,70,.25),rgba(255,130,130,.25));color:rgba(225,228,240,.95);cursor:pointer;font-size:12px;font-weight:500;" title="复制富文本（含图片），可粘贴到Word等">📄 复制图片+文字（Word）</button>'
            + '</div></div></div>';
        try {
            top.document.body.insertAdjacentHTML('beforeend', modalHtml);
        } catch (_) {}
        // 创建后立即同步当前主题
        try {
            var _saved = localStorage.getItem('cxaiSetting.theme') || 'auto';
            var _resolved = _saved;
            if (_saved === 'auto') {
                _resolved = window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
            }
            _applyCopyModalTheme(_resolved);
        } catch (e) { console.warn('[AI智脑Pro] 复制弹窗初始主题同步失败:', e.message); }
    }
    function _applyCopyModalTheme(theme) {
        try {
            var ov = top.document.getElementById('cxai-copy-modal-overlay');
            if (!ov) return;
            if (theme === 'light') {
                ov.style.background = 'rgba(255,255,255,.92)';
                var ct = ov.querySelector('#cxai-copy-modal-content');
                if (ct) {
                    ct.style.background = '#ffffff';
                    ct.style.border = '1px solid rgba(0,0,0,.1)';
                    ct.style.boxShadow = '0 12px 40px rgba(0,0,0,.1)';
                    ct.style.color = 'rgba(30,30,40,.95)';
                }
                var h3 = ov.querySelector('#cxai-copy-modal-content h3');
                if (h3) h3.style.color = 'rgba(30,30,40,.95)';
                var v = top.document.getElementById('cxai-copy-modal-view');
                if (v) {
                    v.style.background = '#f8f9fa';
                    v.style.border = '1px solid rgba(0,0,0,.08)';
                    v.style.color = 'rgba(30,30,40,.92)';
                }
                var f = top.document.getElementById('cxai-copy-modal-footer');
                if (f) f.style.borderTop = '1px solid rgba(0,0,0,.08)';
                // 按钮文字颜色
                var cancelBtn = ov.querySelector('#cxai-copy-modal-cancel');
                if (cancelBtn) cancelBtn.style.color = 'rgba(30,30,40,.65)';
                var plainBtn = ov.querySelector('#cxai-copy-modal-copy-plain');
                if (plainBtn) plainBtn.style.color = 'rgba(30,30,40,.85)';
                var htmlBtn = ov.querySelector('#cxai-copy-modal-copy-html');
                if (htmlBtn) htmlBtn.style.color = 'rgba(30,30,40,.85)';
            } else {
                ov.style.background = 'rgba(0,0,0,.6)';
                var ct2 = ov.querySelector('#cxai-copy-modal-content');
                if (ct2) {
                    ct2.style.background = '#1e1e2e';
                    ct2.style.border = '1px solid rgba(255,255,255,.1)';
                    ct2.style.boxShadow = '0 8px 32px rgba(0,0,0,.4)';
                    ct2.style.color = 'rgba(210,216,234,.95)';
                }
                var h3_2 = ov.querySelector('#cxai-copy-modal-content h3');
                if (h3_2) h3_2.style.color = 'rgba(210,216,234,.95)';
                var v2 = top.document.getElementById('cxai-copy-modal-view');
                if (v2) {
                    v2.style.background = '#11111b';
                    v2.style.border = '1px solid rgba(255,255,255,.1)';
                    v2.style.color = 'rgba(210,216,234,.90)';
                }
                var f2 = top.document.getElementById('cxai-copy-modal-footer');
                if (f2) f2.style.borderTop = '1px solid rgba(255,255,255,.05)';
                var cancelBtn2 = ov.querySelector('#cxai-copy-modal-cancel');
                if (cancelBtn2) cancelBtn2.style.color = 'rgba(180,186,206,.7)';
            }
        } catch (e) { console.warn('[AI智脑Pro] 复制弹窗主题同步失败:', e.message); }
    }
    function _hideOverlay() {
        try {
            var ov = top.document.getElementById('cxai-copy-modal-overlay');
            if (ov) ov.style.display = 'none';
        } catch (_) {}
    }
    function _showOverlay() {
        _ensureOverlay();
        try {
            var ov = top.document.getElementById('cxai-copy-modal-overlay');
            if (ov) {
                ov.style.display = 'flex';
                // 每次显示时同步主题（用户可能在弹窗隐藏期间切换了主题）
                try {
                    var _saved = localStorage.getItem('cxaiSetting.theme') || 'auto';
                    var _resolved = _saved;
                    if (_saved === 'auto') {
                        _resolved = window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
                    }
                    _applyCopyModalTheme(_resolved);
                } catch (e) { console.warn('[AI智脑Pro] 复制弹窗显示主题同步失败:', e.message); }
            }
        } catch (_) {}
    }
    // 字体解密 Promise（提升到 IIFE 顶层，供 pill 按钮直接调用）
    function _ensureFontDecrypted() {
        return new Promise(function (resolve) {
            try {
                if (!cxai_isFontDecryptEnabled()) { resolve(); return; }
                if ($('.font-cxsecret').length === 0) { resolve(); return; }
                if (typeof cxai_decryptFont !== 'function') { resolve(); return; }
                if (_cxaiFontTableCache || GM_getResourceText('Table')) {
                    cxai_decryptFont();
                    resolve();
                } else {
                    console.log('[AI智脑Pro复制] 字体解密: 映射表未就绪，尝试直接获取...');
                    _cxaiFetchFontTable(null);
                    var _wait = 0;
                    var _interval = setInterval(function () {
                        _wait += 200;
                        if (_cxaiFontTableCache || _wait >= 5000) {
                            clearInterval(_interval);
                            if (_cxaiFontTableCache) {
                                try { cxai_decryptFont(); } catch (e) {}
                            }
                            resolve();
                        }
                    }, 200);
                }
            } catch (_) { resolve(); }
        });
    }
    // 等待所有 iframe 加载完成（提升到 IIFE 顶层，供 pill 按钮直接调用）
    function _waitForAllIframes(doc, depth) {
        depth = depth || 0;
        if (depth > 5) return Promise.resolve();
        if (!doc || !doc.querySelectorAll) return Promise.resolve();
        return new Promise(function (resolve) {
            var frames = doc.querySelectorAll('iframe');
            if (frames.length === 0) { resolve(); return; }
            var pending = frames.length;
            var resolved = false;
            function checkDone() {
                pending--;
                if (pending <= 0 && !resolved) { resolved = true; resolve(); }
            }
            for (var i = 0; i < frames.length; i++) {
                (function(f) {
                    if (!f) { checkDone(); return; }
                    try {
                        var fdoc = f.contentDocument;
                        if (fdoc && fdoc.body && fdoc.body.children.length > 0) {
                            _waitForAllIframes(fdoc, depth + 1).then(checkDone);
                        } else {
                            pending--;
                            if (pending <= 0 && !resolved) { resolved = true; resolve(); }
                        }
                    } catch (e) { checkDone(); }
                })(frames[i]);
            }
            setTimeout(function () { if (!resolved) { resolved = true; resolve(); } }, 8000);
        });
    }
    try {
        top.document.addEventListener('click', function (e) {
            if (e.target.id === 'cxai-copy-modal-cancel') _hideOverlay();
            if (e.target.id === 'cxai-copy-modal-overlay') _hideOverlay();
        });
    } catch (_) {}
    try {
        top.document.addEventListener('click', function (e) {
            var btnPlain = e.target.closest('#cxai-copy-modal-copy-plain');
            var btnHtml = e.target.closest('#cxai-copy-modal-copy-html');
            if (!btnPlain && !btnHtml) return;
            _ensureOverlay();
            var _doc;
            try { _doc = top.document; } catch(_) { _doc = document; }
            var textarea = _doc.getElementById('cxai-copy-modal-textarea');
            var text = textarea ? textarea.value : '';
            var isPlainMode = !!btnPlain;
            cxaiShowCopyToast(isPlainMode ? '正在复制...' : '正在下载图片...');
            var imgUrls = [];
            text.replace(/\[图片:(https?:\/\/[^\]]+)\]/g, function(m, url) { imgUrls.push(url); return m; });
            var imgMap = {};
        var done = 0;
        if (imgUrls.length === 0 || isPlainMode) {
            _doCopy(text, {}, isPlainMode);
            return;
        }
        imgUrls.forEach(function(url) {
            GM_xmlhttpRequest({
                method: 'GET', url: url, responseType: 'blob',
                onload: function(resp) {
                    var reader = new FileReader();
                    reader.onloadend = function() {
                        imgMap[url] = reader.result;
                        done++;
                        if (done === imgUrls.length) _doCopy(text, imgMap, false);
                    };
                    reader.readAsDataURL(resp.response);
                },
                onerror: function() { imgMap[url] = url; done++; if (done === imgUrls.length) _doCopy(text, imgMap, false); },
                ontimeout: function() { imgMap[url] = url; done++; if (done === imgUrls.length) _doCopy(text, imgMap, false); }
            });
        });
        function _doCopy(text, imgMap, plainOnly) {
            var plainText = text.replace(/\[图片:(https?:\/\/[^\]]+)\]/g, function(m, url) {
                return '[图片: ' + url + ']';
            });
            if (plainOnly) {
                cxFallbackCopy(plainText);
                cxaiShowCopyToast('✅ 已复制（可粘贴到AI）');
                _hideOverlay();
                return;
            }
            var html = text.replace(/\[图片:(https?:\/\/[^\]]+)\]/g, function(m, url) {
                var src = imgMap[url] || url;
                return '<div style="margin:4px 0;"><img src="' + src + '" style="max-width:400px;max-height:200px;" /></div>';
            });
            html = html.replace(/^(# .+)$/gm, '<h2>$1</h2>');
            html = html.replace(/^(\d+)\. (.+)$/gm, '<p><strong>$1. </strong>$2</p>');
            html = html.replace(/^([A-G])\. (.+)$/gm, '<br/><strong>$1. </strong>$2');
            html = '<div style="font-family:sans-serif;font-size:14px;line-height:1.8;">' + html + '</div>';
            cxaiCopyToClipboard(plainText, html).then(function() {
                cxaiShowCopyToast('✅ 已复制（含' + Object.keys(imgMap).length + '张图片）');
                _hideOverlay();
            }).catch(function() {
                cxaiShowCopyToast('复制失败');
            });
        }
    });
    } catch (_) {}
    var _cxaiLastUrl = location.href;
    setInterval(function () {
        if (location.href !== _cxaiLastUrl) {
            _cxaiLastUrl = location.href;
            _hideOverlay();
        }
    }, 500);
    document.addEventListener('click', function (e) {
        var copyBtn = e.target.closest('#cxai-copy-btn');
        if (!copyBtn) return;
        console.log('[AI智脑Pro复制] 开始采集题目...');
        _ensureFontDecrypted().then(function () {
            return _waitForAllIframes(document);
        }).then(function () {
            return cxaiCollectAllQuestions();
        }).then(function (result) {
            var content = result.text || '';
            var images = result.images || [];
            console.log('[AI智脑Pro复制] 采集完成，题目数:', content ? content.split('\n').filter(function(l){return /^\d+\./.test(l)}).length : 0, '内容长度:', content.length);
            if (!content || !content.trim()) {
                cxaiShowCopyToast('未找到题目');
                return;
            }
            if (_isCopyModalPage()) _showOverlay();
            var _ta, _viewDoc;
            try { _viewDoc = top.document; } catch (_) { _viewDoc = document; }
            _ta = _viewDoc.getElementById('cxai-copy-modal-textarea');
            if (_ta) _ta.value = content;
            var view = _viewDoc.getElementById('cxai-copy-modal-view');
            if (view) {
                var html = content.replace(/\[图片:(https?:\/\/[^\]]+)\]/g, function(match, url) {
                    return '<div style="margin:4px 0;display:inline-block;"><img src="' + url + '" style="max-width:100%;max-height:200px;border-radius:4px;border:1px solid rgba(255,255,255,.1);" onerror="this.style.display=\'none\'" /></div>';
                });
                html = html.replace(/\[图片\d+\]: (https?:\/\/[^\s]+)/g, function(match, url) {
                    return '<div style="margin:4px 0"><img src="' + url + '" style="max-width:100%;max-height:200px;border-radius:4px;border:1px solid rgba(255,255,255,.1);" onerror="this.style.display=\'none\'" /></div>';
                });
                html = html.replace(/^(\d+\.) (.+)$/gm, '<span style="color:rgba(165,180,252,.9);font-weight:600;">$1</span> $2');
                html = html.replace(/^([A-G])\. (.+)$/gm, '<span style="color:rgba(94,234,212,.8);font-weight:500;">$1.</span> $2');
                html = html.replace(/^(# .+)$/gm, '<span style="color:rgba(245,210,70,.9);font-weight:600;">$1</span>');
                view.innerHTML = html;
                console.log('[AI智脑Pro复制] view已渲染，innerHTML长度:', view.innerHTML.length);
            } else {
                console.warn('[AI智脑Pro复制] 未找到 view 元素!');
            }
        });
    }, true);

    function cxaiTitleToText(node) {
        if (!node) return '';
        var imgPlaceholders = [];
        var imgs = node.querySelectorAll('img');
        for (var ii = 0; ii < imgs.length; ii++) {
            var src = imgs[ii].getAttribute('data-src') || imgs[ii].getAttribute('data-original') || imgs[ii].getAttribute('data-lazy') || imgs[ii].src || '';
            if (src && src.indexOf('data:') !== 0 && src.indexOf('http') !== -1) {
                imgPlaceholders.push(' [图片:' + src + '] ');
            }
        }
        // 优先用 innerText 保留可见文本结构，回退到 textContent
        var text = (node.innerText || node.textContent || '').replace(/\s+/g, ' ').trim();
        if (imgPlaceholders.length > 0) {
            text = text + imgPlaceholders.join('');
        }
        return text;
    }
    function cxaiExtractImgsFromText(text) {
        if (!text) return [];
        var matches = text.match(/\[图片:(https?:\/\/[^\]]+)\]/g) || [];
        return matches.map(function(s) {
            var m = s.match(/\[图片:(.+)\]/);
            return m ? m[1] : null;
        }).filter(Boolean);
    }
    function cxaiExtractContainerImgs(box, titleNode, ul) {
        if (!box) return [];
        var excludeNodes = [];
        if (ul) excludeNodes.push(ul);
        var allImgs = Array.prototype.slice.call(box.querySelectorAll('img'));
        return allImgs.filter(function(img) {
            if (excludeNodes.some(function(en) { return en.contains(img); })) return false;
            var src = img.src || img.getAttribute('data-src') || '';
            if (!src || src.indexOf('data:') === 0) return false;
            return true;
        }).map(function(img) {
            return img.src || img.getAttribute('data-src') || '';
        }).filter(Boolean);
    }
    function cxaiExtractQuestionsFromDoc(doc) {
        var questions = [];
        var timuContainers = Array.prototype.slice.call(doc.querySelectorAll('.TiMu'));
        if (timuContainers.length > 0) {
            timuContainers.forEach(function (box) {
                var titleNode = box.querySelector('.Zy_TItle .fontLabel, .Zy_Title .fontLabel, .newZy_TItle .fontLabel, .newZy_Title .fontLabel')
                    || box.querySelector('.Zy_TItle, .Zy_Title, .newZy_TItle, .newZy_TTitle');
                var title = cxaiTitleToText(titleNode);
                if (!title) return;
                var titleImgs = cxaiExtractImgsFromText(title);
                var ul = box.querySelector('ul.Zy_ulTop.w-top.fl');
                var lis = ul ? Array.prototype.slice.call(ul.querySelectorAll(':scope > li')) : [];
                var options = lis.map(function (li, idx) {
                    var p = li.querySelector('p') || li.querySelector('a') || li;
                    var text = cxaiTitleToText(p);
                    return String.fromCharCode(65 + idx) + '. ' + text;
                }).filter(Boolean);
                var containerImgs = cxaiExtractContainerImgs(box, titleNode, ul);
                containerImgs.forEach(function(url) {
                    if (titleImgs.indexOf(url) === -1) {
                        title += ' [图片:' + url + ']';
                        titleImgs.push(url);
                    }
                });
                var _seenImg = {}; titleImgs = titleImgs.filter(function(u) { if (_seenImg[u]) return false; _seenImg[u] = true; return true; });
                questions.push({ title: title, options: options, images: titleImgs });
            });
            if (questions.length > 0) return questions;
        }
        var questionLis = Array.prototype.slice.call(doc.querySelectorAll('.mark_table .questionLi, .questionLi'));
        if (questionLis.length > 0) {
            questionLis.forEach(function (li) {
                var nameNode = li.querySelector('.mark_name');
                var title = cxaiTitleToText(nameNode);
                if (!title) return;
                var titleImgs = cxaiExtractImgsFromText(title);
                var answerPs = Array.prototype.slice.call(li.querySelectorAll('.stem_answer .answer_p'));
                var options = answerPs.map(function (p, idx) {
                    var text = cxaiTitleToText(p);
                    return String.fromCharCode(65 + idx) + '. ' + text;
                }).filter(Boolean);
                var containerImgs = cxaiExtractContainerImgs(li, nameNode, null);
                containerImgs.forEach(function(url) {
                    if (titleImgs.indexOf(url) === -1) {
                        title += ' [图片:' + url + ']';
                        titleImgs.push(url);
                    }
                });
                var _seenImg2 = {}; titleImgs = titleImgs.filter(function(u) { if (_seenImg2[u]) return false; _seenImg2[u] = true; return true; });
                questions.push({ title: title, options: options, images: titleImgs });
            });
            if (questions.length > 0) return questions;
        }
        var pyMians = Array.prototype.slice.call(doc.querySelectorAll('.Py-mian1'));
        if (pyMians.length > 0) {
            pyMians.forEach(function (box) {
                var titleNode = box.querySelector('.Py-m1-title, .Py-mian-T, .mark_name, h3');
                var title = cxaiTitleToText(titleNode);
                if (!title) return;
                var titleImgs = cxaiExtractImgsFromText(title);
                var optionNodes = Array.prototype.slice.call(box.querySelectorAll('.xuanxiang li, .stem_answer .answer_p, li'));
                var options = optionNodes.map(function (n, idx) {
                    var text = cxaiTitleToText(n);
                    return String.fromCharCode(65 + idx) + '. ' + text;
                }).filter(function (t) { return t.length > 3; });
                var containerImgs = cxaiExtractContainerImgs(box, titleNode, null);
                containerImgs.forEach(function(url) {
                    if (titleImgs.indexOf(url) === -1) {
                        title += ' [图片:' + url + ']';
                        titleImgs.push(url);
                    }
                });
                var _seenImg3 = {}; titleImgs = titleImgs.filter(function(u) { if (_seenImg3[u]) return false; _seenImg3[u] = true; return true; });
                questions.push({ title: title, options: options, images: titleImgs });
            });
            if (questions.length > 0) return questions;
        }
        var primarySelectors = [
            '.Zy_TItle .fontLabel', '.Zy_Title .fontLabel',
            '.newZy_TItle .fontLabel', '.newZy_TTitle .fontLabel',
            '[class*="Zy_"][class*="TItle"] .fontLabel',
            '[class*="Zy_"][class*="Title"] .fontLabel',
            '.mark_name',
            '.Py-mian-T'
        ];
        var fallbackSelectors = ['.Zy_TItle', '.Zy_Title', '.newZy_TItle', '.newZy_TTitle', '.mark_name', '.Py-mian-T'];
        var seen = {};
        function addFromSelectors(selectors) {
            selectors.forEach(function (sel) {
                Array.prototype.slice.call(doc.querySelectorAll(sel)).forEach(function (n) {
                    var titleText = cxaiTitleToText(n);
                    if (titleText && !seen[titleText]) {
                        seen[titleText] = true;
                        var imgs = cxaiExtractImgsFromText(titleText);
                        questions.push({ title: titleText, options: [], images: imgs });
                    }
                });
            });
        }
        addFromSelectors(primarySelectors);
        if (questions.length === 0) addFromSelectors(fallbackSelectors);
        if (questions.length === 0) {
            var body = doc.body;
            if (body) {
                var fullText = body.innerText || body.textContent || "";
                var qPattern = /(?:^|\n)\s*(\d+)\s*[.．、]\s*[\[【]?(单选题|多选题|判断题|填空题|简答题|论述题|名词解释|翻译题|写作题|选择题|不定项选择)[】\]]?\s*\n?([\s\S]*?)(?=(?:^|\n)\s*\d+\s*[.．、]\s*[\[【]?(?:单选题|多选题|判断题|填空题|简答题|论述题|名词解释|翻译题|写作题|选择题|不定项选择)|$)/g;
                var m;
                while ((m = qPattern.exec(fullText)) !== null) {
                    var qNum = m[1];
                    var qType = m[2];
                    var qBody = m[3] || "";
                    if (qBody.trim().length < 3) continue;
                    var optMatches = qBody.match(/(?:^|\n)\s*([A-G])\s*[.．、\s]\s*(.+)/g);
                    var opts = [];
                    var titleText = qBody;
                    if (optMatches && optMatches.length >= 2) {
                        opts = optMatches.map(function(line) {
                            var om = line.trim().match(/^([A-G])\s*[.．、\s]\s*(.+)/);
                            return om ? om[1] + ". " + om[2].trim() : null;
                        }).filter(Boolean);
                        var firstOptIdx = qBody.indexOf(optMatches[0].trim());
                        titleText = qBody.substring(0, firstOptIdx).trim();
                    }
                    titleText = titleText.replace(/^\s*\n?/, "").trim();
                    if (titleText.length > 2) {
                        questions.push({ title: titleText, options: opts, type: qType, images: [] });
                    }
                }
                if (questions.length === 0) {
                    var loosePattern = /(?:^|\n)\s*(\d+)\s*[.．、\)\）]\s*([\s\S]*?)(?=(?:^|\n)\s*\d+\s*[.．、\)\）]\s*[A-Da-d]|[A-G]\s*[.．、\s]|$)/g;
                    var lm;
                    while ((lm = loosePattern.exec(fullText)) !== null) {
                        var lBody = lm[2] || "";
                        if (lBody.trim().length < 5) continue;
                        var lOpts = lBody.match(/(?:^|\n)\s*([A-G])\s*[.．、\s]\s*(.+)/g);
                        if (lOpts && lOpts.length >= 2) {
                            var lTitle = lBody.substring(0, lBody.indexOf(lOpts[0].trim())).trim();
                            var lParsedOpts = lOpts.map(function(line) {
                                var om2 = line.trim().match(/^([A-G])\s*[.．、\s]\s*(.+)/);
                                return om2 ? om2[1] + ". " + om2[2].trim() : null;
                            }).filter(Boolean);
                            if (lTitle.length > 2) {
                                questions.push({ title: lTitle, options: lParsedOpts, images: [] });
                            }
                        }
                    }
                }
            }
        }
        return questions;
    }
    function cxaiExtractByWalkingDOM(doc) {
        var questions = [];
        if (!doc || !doc.body) return questions;
        var allEls = doc.body.querySelectorAll('*');
        for (var i = 0; i < allEls.length; i++) {
            var el = allEls[i];
            if (el.tagName === 'SCRIPT' || el.tagName === 'STYLE' || el.tagName === 'NOSCRIPT') continue;
            // 不跳过隐藏元素（任务点完成后题目可能被 display:none，但仍需可复制）
            var t = el.textContent || '';
            if (t.length < 10) continue;
            var optCount = (t.match(/(?:^|\n)\s*[A-D]\s*[.．、]\s*\S/g) || []).length;
            if (optCount >= 2) {
                var lines = t.split('\n').map(function(l) { return l.trim(); }).filter(function(l) { return l.length > 0; });
                var opts = [];
                var titleParts = [];
                for (var j = 0; j < lines.length; j++) {
                    var om = lines[j].match(/^([A-D])\s*[.．、]\s*(.+)/);
                    if (om) {
                        opts.push(om[1] + '. ' + om[2].trim());
                    } else if (opts.length === 0 && lines[j].length > 2) {
                        titleParts.push(lines[j]);
                    }
                }
                var titleText = titleParts.join(' ').trim();
                if (titleText.length > 2 && opts.length >= 2) {
                    var key = titleText.substring(0, 30);
                    var isDup = false;
                    for (var k = 0; k < questions.length; k++) {
                        if (questions[k].title.substring(0, 30) === key) { isDup = true; break; }
                    }
                    if (!isDup) {
                        questions.push({ title: titleText, options: opts, images: [] });
                    }
                }
            }
        }
        return questions;
    }
    function cxaiCollectFromDoc(doc) {
        var sections = [];
        var header = '';
        var h3 = doc.querySelector('.ceyan_name h3');
        if (h3 && h3.textContent) header = h3.textContent.trim();
        if (!header) {
            var testName = doc.querySelector('.newTestTitle .TestTitle_name');
            if (testName && testName.textContent) header = testName.textContent.trim();
        }
        if (!header) {
            var h2s = Array.prototype.slice.call(doc.querySelectorAll('h2'));
            var anchor = h2s.filter(function (h) { return h.textContent && h.textContent.indexOf('章节详情') !== -1; });
            if (anchor.length && anchor[0].textContent) header = anchor[0].textContent.trim();
        }
        var questions = cxaiExtractQuestionsFromDoc(doc);
        console.log('[AI智脑Pro复制] doc=' + (doc.title || doc.location?.href || 'unknown') + ' 提取到 ' + questions.length + ' 道题');
        if (questions.length > 0) {
            sections.push({ header: header || doc.title || '', questions: questions });
        }
        var frames = Array.prototype.slice.call(doc.querySelectorAll('iframe'));
        console.log('[AI智脑Pro复制] 找到 ' + frames.length + ' 个 iframe，尝试递归...');
        for (var fi = 0; fi < frames.length; fi++) {
            var frame = frames[fi];
            try {
                var fdoc = frame.contentDocument || (frame.contentWindow && frame.contentWindow.document);
                if (fdoc && fdoc.body) {
                    console.log('[AI智脑Pro复制] iframe[' + fi + '] 可访问，src=' + (frame.src || 'none').slice(0, 80));
                    sections = sections.concat(cxaiCollectFromDoc(fdoc));
                }
            } catch (err) {
                console.log('[AI智脑Pro复制] iframe[' + fi + '] 跨域无法访问: ' + (frame.src || 'none').slice(0, 80));
            }
        }
        return sections;
    }
    function cxaiCollectAllQuestions() {
        return new Promise(function (resolve) {
            var sections = cxaiCollectFromDoc(document);
            var totalQ = 0;
            sections.forEach(function(s) { if (s.questions) totalQ += s.questions.length; });
            if (totalQ === 0) {
                setTimeout(function () {
                    var retry = cxaiCollectFromDoc(document);
                    var retryQ = 0;
                    retry.forEach(function(s) { if (s.questions) retryQ += s.questions.length; });
                    if (retryQ === 0) {
                        var domWalk = cxaiExtractByWalkingDOM(document);
                        if (domWalk.length > 0) {
                            retry = [{ header: document.title || '', questions: domWalk }];
                        }
                    }
                    buildAndResolve(retry);
                }, 2000);
            } else {
                buildAndResolve(sections);
            }
            function buildAndResolve(sections) {
                var lines = [];
                var allImages = [];
                var seenTitles = {}; // 全局去重：同一题目只保留第一次提取的结果
                sections.forEach(function (section) {
                    if (section.questions && section.questions.length) {
                        if (section.header) {
                            lines.push('# ' + section.header);
                            lines.push('');
                        }
                        section.questions.forEach(function (q, idx) {
                            var titleKey = (q.title || '').substring(0, 40).trim();
                            if (titleKey && seenTitles[titleKey]) return; // 跳过重复题目
                            if (titleKey) seenTitles[titleKey] = true;
                            lines.push((idx + 1) + '. ' + q.title);
                            // 图片去重：标题里已经包含的图片不再单独输出一行
                            var titleImgUrls = [];
                            if (q.title) {
                                var imgMatches = q.title.match(/\[图片:(https?:\/\/[^\]]+)\]/g) || [];
                                imgMatches.forEach(function(m) {
                                    var url = m.replace(/^\[图片:/, '').replace(/\]$/, '');
                                    if (url) titleImgUrls.push(url);
                                });
                            }
                            if (q.images && q.images.length) {
                                var seenImgs = {};
                                q.images.forEach(function(imgUrl) {
                                    if (!seenImgs[imgUrl]) {
                                        seenImgs[imgUrl] = true;
                                        // 如果标题里已经包含了该图片，只记录到 allImages，不重复输出到 lines
                                        if (titleImgUrls.indexOf(imgUrl) === -1) {
                                            allImages.push(imgUrl);
                                            lines.push('[图片] ' + imgUrl);
                                        } else {
                                            allImages.push(imgUrl); // 图片仍需复制，但不重复打印
                                        }
                                    }
                                });
                            }
                            if (q.options && q.options.length) {
                                q.options.forEach(function (opt) { lines.push(opt); });
                            }
                            lines.push('');
                        });
                    }
                });
                resolve({ text: lines.join('\n'), images: allImages });
            }
        });
    }
    function cxaiCopyToClipboard(text, html) {
        return new Promise(function (resolve, reject) {
            if (navigator.clipboard && navigator.clipboard.write) {
                var htmlBlob = new Blob([html || text], { type: 'text/html' });
                var textBlob = new Blob([text], { type: 'text/plain' });
                var item = new ClipboardItem({
                    'text/html': htmlBlob,
                    'text/plain': textBlob
                });
                navigator.clipboard.write([item]).then(resolve).catch(function () {
                    _cxaiFallbackCopy(text, html, resolve);
                });
            } else {
                _cxaiFallbackCopy(text, html, resolve);
            }
        });
    }
    function _cxaiFallbackCopy(text, html, resolve) {
        if (html && typeof GM_setClipboard === 'function') {
            GM_setClipboard(html, 'html');
            resolve();
        } else if (html) {
            _fallbackHtmlCopy(text, html, resolve);
        } else {
            cxFallbackCopy(text); resolve();
        }
    }
    function _fallbackHtmlCopy(text, html, resolve) {
        if (html) {
            var div = document.createElement('div');
            div.innerHTML = html;
            div.style.cssText = 'position:fixed;left:-9999px;top:0;opacity:0;';
            document.body.appendChild(div);
            var range = document.createRange();
            range.selectNodeContents(div);
            var sel = window.getSelection();
            sel.removeAllRanges();
            sel.addRange(range);
            try { document.execCommand('copy'); } catch (e) {}
            sel.removeAllRanges();
            document.body.removeChild(div);
            resolve();
        } else if (navigator.clipboard && navigator.clipboard.writeText) {
            navigator.clipboard.writeText(text).then(resolve).catch(function () {
                cxFallbackCopy(text); resolve();
            });
        } else {
            cxFallbackCopy(text); resolve();
        }
    }
    function cxFallbackCopy(text) {
        var ta = document.createElement('textarea');
        ta.value = text;
        ta.style.cssText = 'position:fixed;top:-9999px;left:-9999px;';
        document.body.appendChild(ta);
        ta.select();
        try { document.execCommand('copy'); } catch (_) {}
        document.body.removeChild(ta);
    }
    var _cxaiCopyToastTimer = null;
    function cxaiShowCopyToast(msg) {
        var doc;
        try { doc = top.document; } catch (_) { doc = document; }
        var old = doc.getElementById('cxai-copy-toast');
        if (old) old.remove();
        if (_cxaiCopyToastTimer) { clearTimeout(_cxaiCopyToastTimer); _cxaiCopyToastTimer = null; }
        var el = doc.createElement('div');
        el.id = 'cxai-copy-toast';
        el.textContent = msg;
        el.style.cssText = 'position:fixed;left:50%;top:24px;transform:translateX(-50%);background:rgba(0,0,0,.78);color:#fff;padding:8px 16px;border-radius:6px;font-size:13px;z-index:100001;pointer-events:none;';
        doc.body.appendChild(el);
        _cxaiCopyToastTimer = setTimeout(function () { el.remove(); _cxaiCopyToastTimer = null; }, 1800);
    }
    window.cxaiTriggerCopyFlow = function() {
        cxai_logger('📋 开始复制题目流程...', 'info');
        _ensureFontDecrypted().then(function () {
            cxai_logger('📋 字体解密完成，等待 iframe...', 'gray');
            return _waitForAllIframes(document);
        }).then(function () {
            cxai_logger('📋 开始收集题目...', 'gray');
            return cxaiCollectAllQuestions();
        }).then(function (result) {
            var content = result.text || '';
            var images = result.images || [];
            cxai_logger('📋 题目收集完成，内容长度: ' + content.length, 'gray');
            if (!content || !content.trim()) {
                cxaiShowCopyToast('未找到题目');
                cxai_logger('📋 未找到题目内容', 'warn');
                return;
            }
            if (_isCopyModalPage()) _showOverlay();
            var _copyDoc;
            try { _copyDoc = top.document; } catch(_) { _copyDoc = document; }
            var _ta = _copyDoc.getElementById('cxai-copy-modal-textarea');
            if (_ta) _ta.value = content;
            var view = _copyDoc.getElementById('cxai-copy-modal-view');
            if (view) {
                var html = content.replace(/\[图片:(https?:\/\/[^\]]+)\]/g, function(match, url) {
                    return '<div style="margin:4px 0;display:inline-block;"><img src="' + url + '" style="max-width:100%;max-height:200px;border-radius:4px;border:1px solid rgba(255,255,255,.1);" onerror="this.style.display=\'none\'" /></div>';
                });
                html = html.replace(/\[图片\d+\]: (https?:\/\/[^\s]+)/g, function(match, url) {
                    return '<div style="margin:4px 0"><img src="' + url + '" style="max-width:100%;max-height:200px;border-radius:4px;border:1px solid rgba(255,255,255,.1);" onerror="this.style.display=\'none\'" /></div>';
                });
                html = html.replace(/^(\d+\.) (.+)$/gm, '<span style="color:rgba(165,180,252,.9);font-weight:600;">$1</span> $2');
                html = html.replace(/^([A-G])\. (.+)$/gm, '<span style="color:rgba(94,234,212,.8);font-weight:500;">$1.</span> $2');
                html = html.replace(/^(# .+)$/gm, '<span style="color:rgba(245,210,70,.9);font-weight:600;">$1</span>');
                view.innerHTML = html;
                cxai_logger('📋 题目已渲染到弹窗', 'success');
            } else {
                cxai_logger('📋 未找到弹窗视图元素 #cxai-copy-modal-view', 'warn');
            }
        }).catch(function(err) {
            cxaiShowCopyToast('复制失败: ' + (err && err.message || 'unknown'));
            cxai_logger('📋 复制失败: ' + (err && err.message || 'unknown'), 'error');
        });
    };
    // 复制按钮在 top.document 中，点击时在 top.window 作用域查找函数；同步到 top 确保跨 iframe 可调用
    try { if (top && top !== window) top.cxaiTriggerCopyFlow = window.cxaiTriggerCopyFlow; } catch(_) {}
})();

// 全局暂停状态：true 时停止所有刷课和答题（使用 localStorage 跨 iframe 共享）
function cxai_isPaused() {
    return localStorage.getItem('cxaiSetting._cxaiPaused') === 'true';
}
function cxai_setPaused(val) {
    localStorage.setItem('cxaiSetting._cxaiPaused', val ? 'true' : 'false');
    if (val) {
        cxai_cancelStudyTaskLifecycle();
        cxai_cancelAnswerRequests(false, 'paused');
        if (_cxaiResumeTimer) { clearTimeout(_cxaiResumeTimer); _cxaiResumeTimer = null; }
    }
    // 同步当前窗口 / top 窗口的暂停 UI（面板可能挂载在 iframe 中）
    try {
        var _root = document.getElementById('cxai-float-root');
        if (!_root) {
            try { _root = top.document.getElementById('cxai-float-root'); } catch (_) { _root = null; }
        }
        if (!_root) {
            _root = document.querySelector('#cxai-float-root');
        }
        if (_root) {
            var _dot = _root.querySelector('.cxai-status-dot');
            if (_dot) {
                if (val) { _dot.classList.add('paused'); } else { _dot.classList.remove('paused'); }
            }
        }
        var _btn = document.getElementById('cxai-pause-pill-btn');
        if (!_btn) {
            try { _btn = top.document.getElementById('cxai-pause-pill-btn'); } catch (_) { _btn = null; }
        }
        if (!_btn) {
            _btn = document.querySelector('#cxai-pause-pill-btn');
        }
        if (_btn) {
            if (val) {
                _btn.classList.add('paused');
                _btn.innerHTML = '▶';
                _btn.title = '当前已暂停，点击继续所有刷课和答题任务';
            } else {
                _btn.classList.remove('paused');
                _btn.innerHTML = '⏸';
                _btn.title = '暂停/继续所有刷课和答题任务';
            }
        }
    } catch (e) { /* 忽略 */ }
    // 恢复时主动重启任务循环，避免"恢复后不刷"
    if (!val) {
        if (_cxaiResumeTimer) clearTimeout(_cxaiResumeTimer);
        _cxaiResumeTimer = setTimeout(function() {
            _cxaiResumeTimer = null;
            try {
                if (cxai_isPaused()) {
                    cxai_logger('恢复取消：当前仍为暂停状态', 'warn');
                    return;
                }
            cxai_logger('▶ 任务已恢复，继续答题...', 'success');
            _cxaiPauseMsgShown = false;
            // 检测当前是否在作业/考试页面：URL 或 DOM 元素
            var _curHref = window.location.href || '';
            var _isWorkPage = /doHomeWork|examPaper|readPaper|dowork/i.test(_curHref);
            // DOM 检测（兼容 iframe 上下文）
            if (!_isWorkPage) {
                try {
                    var _formEls = document.querySelectorAll('.Wrappadding form, .zquestions, .Py-mian1');
                    if (_formEls.length > 0) _isWorkPage = true;
                } catch (e) {}
            }
            if (_isWorkPage) {
                // 答题循环（cxai_startDoQuizTimu）有自己的暂停重试循环，会自动继续，不需要干预
                cxai_logger('答题页面检测到，答题循环将自动恢复', 'gray');
            } else if (cxai_mlist && cxai_mlist.length > 0) {
                // 题目列表已就绪，直接继续答题
                if (typeof cxai_missonStart === 'function') cxai_missonStart();
            } else if (_l.pathname.includes('/knowledge/cards')) {
                // 题目列表尚未解析（如刚进入页面 / 容器未加载完），重新初始化而非误判"任务处理完毕"跳页
                cxai_logger('任务列表为空，重新解析章节页面...', 'warn');
                cxai_startCardsPage();
            } else {
                // 其他页面类型：如果任务列表为空不调 missonStart（会误判为处理完毕触发跳页），静默恢复
                cxai_logger('非答题页面，恢复完成', 'gray');
            }
            } catch (e) {
                cxai_logger('恢复失败，请重试', 'error');
            }
        }, 800);
    }
}
// 兼容旧代码的变量别名
var _cxaiPaused = false;
var _cxaiPauseMsgShown = false;

// 颜色映射表（提前定义，避免变量提升问题）
var _cxaiLogColorMap = {
    red: '#dc2626', green: '#059669', blue: '#2563eb',
    yellow: '#ca8a04', orange: '#ea580c', purple: '#7c3aed',
    pink: '#db2777', gray: '#64748b', grey: '#64748b'
};

// 自动登录配置
var cxai_autoLogin = {
    enabled: false,
    phone: '',
    password: ''
};

function cxai_autoLoginDo() {
    if (!cxai_autoLogin.enabled) return;
    var $phone = $('#phone');
    var $pwd = $('#pwd');
    if ($phone.length && $pwd.length) {
        $phone.val(cxai_autoLogin.phone);
        $pwd.val(cxai_autoLogin.password);
        $('a.login_btn').click();
        cxai_logger('自动登录已提交', 'green');
    }
}


try { $('.navshow').find('a:contains(体验新版)')[0] ? $('.navshow').find('a:contains(体验新版)')[0].click() : ''; } catch (e) { /* ignore */ }


// ── 提前定义的函数（ScriptCat hoisting 兼容）──

var _cxaiFontTableCache = null;

var _cxaiFontTableFetchPromise = null;
var _cxaiFontTableCacheKey = 'cxaiSetting.fontTableCacheV1';

function cxai_parseFontTable(raw) {
    try {
        var table = typeof raw === 'string' ? JSON.parse(raw) : raw;
        if (!table || typeof table !== 'object' || Array.isArray(table)) return null;
        var keys = Object.keys(table);
        if (keys.length < 1000 || keys.length > 100000) return null;
        if (!keys.every(function (key) {
            var code = table[key];
            return /^[a-f0-9]{8}$/i.test(key) && Number.isInteger(code) && code > 0 && code <= 65535;
        })) return null;
        return table;
    } catch (_) { return null; }
}

function cxai_getFontTable() {
    var sources = [_cxaiFontTableCache];
    try { sources.push(GM_getValue(_cxaiFontTableCacheKey, '')); } catch (_) {}
    try { sources.push(GM_getResourceText('Table')); } catch (_) {}
    try { sources.push(GM_getResourceText('TableTH')); } catch (_) {}
    for (var i = 0; i < sources.length; i++) {
        var table = cxai_parseFontTable(sources[i]);
        if (!table) continue;
        var raw = typeof sources[i] === 'string' ? sources[i] : JSON.stringify(table);
        _cxaiFontTableCache = raw;
        try { GM_setValue(_cxaiFontTableCacheKey, raw); } catch (_) {}
        return table;
    }
    try { GM_deleteValue(_cxaiFontTableCacheKey); } catch (_) {}
    return null;
}

function cxai_isFontDecryptEnabled() {
    var value = localStorage.getItem('cxaiSetting.decrypt');
    return value === null ? !!cxaiCfg.decrypt : value === 'true';
}

function cxai_decryptFont() {
    if (!cxai_isFontDecryptEnabled()) return false;
    var $styles = $('style:contains(font-cxsecret)');
    if (!$styles.length || !$('.font-cxsecret').length) return false;
    var matchFont = $styles.text().match(/base64,([\w\W]+?)["']/);
    if (!matchFont || !matchFont[1]) return false;
    var table = cxai_getFontTable();
    if (!table) {
        _cxaiFetchFontTable();
        return false;
    }
    var parsed;
    try { parsed = Typr.parse(cxai_base64ToUint8Array(matchFont[1])); }
    catch (error) { console.warn('[AI智脑Pro] 字体解析失败:', error.message); return false; }
    if (!parsed || !parsed[0]) return false;
    var font = parsed[0], map = Object.create(null);
    for (var i = 19968; i < 40870; i++) {
        var gid = Typr.U.codeToGlyph(font, i);
        if (!gid) continue;
        var hash = md5(JSON.stringify(Typr.U.glyphToPath(font, gid))).slice(24);
        if (Object.prototype.hasOwnProperty.call(table, hash)) map[i] = table[hash];
    }
    if (!Object.keys(map).length) {
        console.warn('[AI智脑Pro] 未找到有效字体映射，保留原题目');
        return false;
    }
    $('.font-cxsecret').each(function () {
        var walker = this.ownerDocument.createTreeWalker(this, 4), nodes = [], node;
        while ((node = walker.nextNode())) nodes.push(node);
        nodes.forEach(function (textNode) {
            textNode.nodeValue = Array.from(textNode.nodeValue).map(function (character) {
                var mapped = map[character.charCodeAt(0)];
                return mapped === undefined ? character : String.fromCharCode(mapped);
            }).join('');
        });
        this.classList.remove('font-cxsecret');
    });
    return true;
}

function _cxaiFetchFontTable() {
    if (!cxai_isFontDecryptEnabled()) return Promise.resolve(null);
    if (_cxaiFontTableFetchPromise) return _cxaiFontTableFetchPromise;
    var urls = ['https://116611.xyz/table.json', 'https://tihai.oss-cn-hangzhou.aliyuncs.com/cx_table.json', 'https://www.forestpolice.org/ttf/2.0/table.json'];
    _cxaiFontTableFetchPromise = new Promise(function (resolve) {
        var index = 0;
        function next() {
            if (index >= urls.length) {
                console.warn('[AI智脑Pro] 字体表加载失败，保留题目并等待重试');
                resolve(false);
                return;
            }
            GM_xmlhttpRequest({
                method: 'GET', url: urls[index++], timeout: 10000,
                onload: function (response) {
                    var table = response.status === 200 ? cxai_parseFontTable(response.responseText) : null;
                    if (!table) { next(); return; }
                    _cxaiFontTableCache = JSON.stringify(table);
                    try { GM_setValue(_cxaiFontTableCacheKey, _cxaiFontTableCache); } catch (_) {}
                    try { cxai_decryptFont(); } catch (error) { console.warn('[AI智脑Pro] 字体还原失败:', error.message); }
                    resolve(true);
                },
                onerror: next, ontimeout: next
            });
        }
        next();
    }).finally(function () { _cxaiFontTableFetchPromise = null; });
    return _cxaiFontTableFetchPromise;
}

function cxai_base64ToUint8Array(base64) {
    var data = window.atob(base64);
    var buffer = new Uint8Array(data.length);
    for (var i = 0; i < data.length; ++i) {
        buffer[i] = data.charCodeAt(i);
    }
    return buffer;
}


function cxai_waitForJQueryElement(selector, timeout) {
    timeout = timeout || 30000; // 默认30秒超时
    return new Promise(function (resolve, reject) {
        if ($(selector).length > 0) return resolve();
        var elapsed = 0;
        var interval = setInterval(function () {
            elapsed += 500;
            if ($(selector).length > 0) {
                clearInterval(interval);
                resolve();
            } else if (elapsed >= timeout) {
                clearInterval(interval);
                cxai_logger('等待元素超时: ' + selector, 'red');
                reject(new Error('waitForElement timeout: ' + selector));
            }
        }, 500);
    });
}


// ── 粘贴限制绕过 ──
var _cxaiPasteBypassEnabled = false;
var _cxaiPasteBypassStyleEl = null;

function _cxaiOnPasteBypass(e) {
    var t = e.target;
    if (t && (t.tagName === 'TEXTAREA' || t.tagName === 'INPUT' || t.contentEditable === 'true')) {
        e.stopImmediatePropagation();
    }
}

function cxaiInitPasteBypassToggle(enable) {
    if (enable) {
        if (_cxaiPasteBypassEnabled) return;
        _cxaiPasteBypassEnabled = true;
        _cxaiPasteBypassStyleEl = document.createElement('style');
        _cxaiPasteBypassStyleEl.textContent = 'input,textarea,[contenteditable="true"],.edit_text,.edui-body-container,.ueditor_wrap,.answercontent,.mark_answer,.answerTextContent{-webkit-user-select:text!important;-moz-user-select:text!important;-ms-user-select:text!important;user-select:text!important;-webkit-touch-callout:default!important}';
        document.head.appendChild(_cxaiPasteBypassStyleEl);
        document.addEventListener('paste', _cxaiOnPasteBypass, true);
    } else {
        if (!_cxaiPasteBypassEnabled) return;
        _cxaiPasteBypassEnabled = false;
        document.removeEventListener('paste', _cxaiOnPasteBypass, true);
        if (_cxaiPasteBypassStyleEl) { try { _cxaiPasteBypassStyleEl.remove(); } catch (_) {} _cxaiPasteBypassStyleEl = null; }
        cxai_logger('粘贴限制绕过已关闭', 'gray');
    }
}

function cxaiInitPasteBypass() {
    // 跨 iframe 防重复：只在顶层文档执行一次注入
    try {
        if (top !== window) return;
        if (top._cxaiPasteInjected) return;
        top._cxaiPasteInjected = true;
    } catch (_) { /* 跨域降级：当前文档标记 */ }
    if (localStorage.getItem('cxaiSetting.unlockPaste') !== 'true') return;
    try {
        var script = document.createElement('script');
        script.textContent = '(' + function () {
            'use strict';
            window.editorPaste = function () { return true; };
            var checkObj = setInterval(function () {
                if (window.obj) {
                    if (window.obj.circle) { window.obj.circle.prohibitReplyPasting = 0; }
                    window.obj.isManager = 1;
                    clearInterval(checkObj);
                }
            }, 500);
            setTimeout(function () { clearInterval(checkObj); }, 10000);
            window.addEventListener('paste', function (e) {
                if (localStorage.getItem('cxaiSetting.unlockPaste') !== 'true') return;
                var target = e.target;
                if (target.tagName === 'TEXTAREA' || target.contentEditable === 'true') {
                    e.stopImmediatePropagation();
                }
            }, true);
            var uTimer = setInterval(function () {
                if (!window.UE || !UE.instants) return;
                clearInterval(uTimer);
                for (var key in UE.instants) {
                    if (!UE.instants.hasOwnProperty(key)) continue;
                    var editor = UE.instants[key];
                    if (!editor) continue;
                    try { editor.removeListener('beforepaste', window.editorPaste); } catch (_) { console.warn("[AI智脑Pro] 异常:", _.message); }
                    try { editor.addListener('beforepaste', function () { return true; }); } catch (_) { console.warn("[AI智脑Pro] 异常:", _.message); }
                    if (editor.iframe) {
                        var doc = null;
                        try { doc = editor.iframe.contentDocument; } catch (_) {}
                        if (doc && doc.body) {
                            doc.addEventListener('paste', function (e) {
                                var cd = e.clipboardData || window.clipboardData;
                                if (!cd) return;
                                var hasFile = false;
                                if (cd.items) { for (var i = 0; i < cd.items.length; i++) { if (cd.items[i].kind === 'file') { hasFile = true; break; } } }
                                if (hasFile || !!cd.getData('text/html')) {
                                    e.preventDefault();
                                    e.stopImmediatePropagation();
                                    var text = cd.getData('text/plain');
                                    if (text) editor.execCommand('insertHtml', text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/\n/g, '<br/>'), true);
                                }
                            }, true);
                        }
                    }
                }
            }, 500);
            var cTimer = setInterval(function () {
                var codeEditors = window.codeEditors || {};
                if (Object.keys(codeEditors).length === 0) return;
                clearInterval(cTimer);
                for (var eid in codeEditors) {
                    if (!codeEditors.hasOwnProperty(eid)) continue;
                    var cm = codeEditors[eid];
                    if (cm && !cm._isUnlocked) {
                        cm.on('beforeChange', function (cmInst, change) {
                            if (change.origin === 'paste') {
                                change.cancel();
                                var pastedText = change.text ? change.text.join('\n') : '';
                                var cursor = cmInst.getCursor();
                                cmInst.operation(function () { cmInst.replaceRange(pastedText, cursor); });
                            }
                        });
                        cm._isUnlocked = true;
                    }
                }
            }, 1000);
        } + ')();';
        document.documentElement.appendChild(script);
        script.remove();
        cxai_logger('粘贴限制绕过已注入', 'green');
    } catch (e) {
        cxai_logger('粘贴绕过注入失败: ' + e.message, 'red');
    }
    cxaiInitPasteBypassToggle(true);
}





try { cxaiCfg.decrypt ? cxai_decryptFont() : ''; } catch (e) { console.warn('[AI智脑Pro] cxai_decryptFont error:', e); }

try { cxaiInitPasteBypass(); } catch (e) { console.warn('[AI智脑Pro] pasteBypass error:', e); }


// ← 隐藏面板 / → 显示面板（快捷键）
function _cxaiToggleBox(show) {
    var root = document.getElementById('cxai-float-root');
    if (!root) return;
    if (show) {
        root.classList.remove('hidden-by-f9');
        localStorage.setItem('cxaiSetting.boxHidden', 'false');
        var hint = document.getElementById('cxai-restore-hint');
        if (hint) hint.remove();
    } else {
        root.classList.add('hidden-by-f9');
        localStorage.setItem('cxaiSetting.boxHidden', 'true');
        if (!document.getElementById('cxai-restore-hint')) {
            var _hintDoc;
            try { _hintDoc = top.document; } catch(_) { _hintDoc = document; }
            var hintEl = _hintDoc.createElement('div');
            hintEl.id = 'cxai-restore-hint';
            hintEl.textContent = '已隐藏 — 按 → 键恢复';
            hintEl.style.cssText = 'position:fixed;top:10px;right:10px;background:rgba(30,30,46,.92);color:rgba(200,220,255,.9);padding:8px 16px;border-radius:8px;font-size:12px;z-index:99998;border:1px solid rgba(165,180,252,.2);backdrop-filter:blur(10px);';
            _hintDoc.body.appendChild(hintEl);
            setTimeout(function() { if (hintEl.parentNode) hintEl.remove(); }, 3000);
        }
    }
}
$(document).on('keydown.cxaiArrow', function (e) {
    if (e.keyCode === 37) _cxaiToggleBox(false);  // ← 隐藏
    if (e.keyCode === 39) _cxaiToggleBox(true);   // → 显示
});
try {
    if (top !== window) {
        $(top.document).on('keydown.cxaiArrow', function (e) {
            if (e.keyCode === 37) _cxaiToggleBox(false);
            if (e.keyCode === 39) _cxaiToggleBox(true);
        });
    }
} catch (_) { /* empty */ }

// F9 快捷键显示/隐藏面板（）
function cxaiToggleBoxVisibility() {
    var root = document.getElementById('cxai-float-root');
    // 如果当前在 iframe 中，尝试在顶层文档中查找
    if (!root && top && top.document) {
        try { root = top.document.getElementById('cxai-float-root'); } catch (_) { root = null; }
    }
    if (!root) return;
    root.classList.toggle('hidden-by-f9');
    var hidden = root.classList.contains('hidden-by-f9');
    localStorage.setItem('cxaiSetting.boxHidden', hidden ? 'true' : 'false');
}
$(document).on('keydown.cxaiF9', function (e) {
    if (e.keyCode === 120) cxaiToggleBoxVisibility();
});
try {
    if (top !== window) {
        $(top.document).on('keydown.cxaiF9', function (e) {
            if (e.keyCode === 120) cxaiToggleBoxVisibility();
        });
    }
} catch (_) { console.warn("[AI智脑Pro] 异常:", _.message); }


// 章节答题页面初始化：解析 $mArg 任务点，等待题目容器加载后启动答题循环
// 同时供「脚本加载时自动启动」与「恢复/启动按钮」复用，配合 _cxaiInitPending 防重复触发
function cxai_taskModuleType(task) {
    var property = task && task.property || {};
    if (property.module === 'knowledgeGraph' || property.module === 'knowledge_graph') return property.module;
    return task && task.type || property.module;
}

function cxai_taskIdentityValues(task) {
    var values = [], source = task || {}, property = source.property || {};
    [source, property].forEach(function (record) {
        ['mid', 'objectid', 'objectId', 'workid', 'workId', 'jobid', 'jobId'].forEach(function (key) {
            var value = record[key];
            if (value === undefined || value === null || String(value) === '') return;
            value = String(value);
            if (values.indexOf(value) < 0) values.push(value);
            if (/^work-/.test(value) && values.indexOf(value.slice(5)) < 0) values.push(value.slice(5));
        });
    });
    return values;
}

function cxai_frameMatchesTask(record, identities) {
    var values = record.identities || [], raw = String(record.raw || '');
    return identities.some(function (identity) {
        if (values.indexOf(identity) >= 0) return true;
        var escaped = identity.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        return new RegExp('(?:^|[^A-Za-z0-9_-])' + escaped + '(?=$|[^A-Za-z0-9_-])').test(raw);
    });
}

function cxai_matchTaskFrames(tasks, records) {
    var used = Object.create(null);
    return tasks.map(function (task) {
        var identities = cxai_taskIdentityValues(task), candidates = [];
        records.forEach(function (record, index) {
            if (!used[index] && identities.length && cxai_frameMatchesTask(record, identities)) candidates.push(index);
        });
        if (candidates.length !== 1) return { task: task, record: null, reason: candidates.length ? 'multiple' : 'missing' };
        used[candidates[0]] = true;
        return { task: task, record: records[candidates[0]], reason: null };
    });
}

function cxai_taskIsAlreadyComplete(task) {
    return !!task && (task.isPassed === true || task.isPassed === 'true' || task.isPassed === 1 || task.isPassed === '1');
}

function cxai_collectTaskFrameRecords() {
    var records = [];
    $('.wrap .ans-cc .ans-attach-ct, .ans-job-ct').each(function () {
        var container = this;
        $(container).find('iframe').each(function () {
            if (records.some(function (record) { return record.frame === this; }, this)) return;
            var frame = this, raw = [frame.getAttribute('data') || '', frame.getAttribute('src') || '', container.getAttribute('data') || ''].join(' ');
            try { raw += ' ' + decodeURIComponent(raw); } catch (_) {}
            var identities = [];
            function collect(value) {
                if (!value || typeof value !== 'object') return;
                Object.keys(value).forEach(function (key) {
                    var child = value[key];
                    if (/^(?:mid|objectid|workid|jobid)$/i.test(key) && child !== undefined && child !== null) identities.push(String(child));
                    else if (child && typeof child === 'object') collect(child);
                });
            }
            [frame.getAttribute('data'), container.getAttribute('data')].forEach(function (text) {
                try { collect(JSON.parse(text || '{}')); } catch (_) {}
            });
            try {
                var url = new URL(frame.getAttribute('src') || '', document.baseURI);
                ['mid', 'objectid', 'objectId', 'workId', 'workid', 'jobid', 'jobId'].forEach(function (key) {
                    if (url.searchParams.get(key)) identities.push(url.searchParams.get(key));
                });
            } catch (_) {}
            records.push({ frame: frame, container: container, identities: identities, raw: raw });
        });
    });
    return records;
}

var _cxaiActiveTaskScope = null;
var _cxaiCardsQueueRoute = null;
var _cxaiCardsQueueInventory = null;
var _cxaiTaskAdvanceTimer = null;
var _cxaiTaskNavigationEpoch = 0;

function cxai_studyDocumentHref(doc) {
    try { return doc && String(doc.location && doc.location.href || doc.URL || '') || ''; } catch (_) { return ''; }
}

function cxai_studyFrameDocument(frame) {
    try { return frame && (frame.contentDocument || frame.contentWindow && frame.contentWindow.document) || null; }
    catch (_) { return null; }
}

function cxai_studyFrameSrc(frame) {
    try {
        if (!frame) return '';
        var raw = frame.getAttribute && frame.getAttribute('src');
        return raw === null || raw === '' ? '' : String(frame.src || raw || '');
    } catch (_) { return ''; }
}

function cxai_isStudyPlaceholder(href) {
    return !href || /^about:blank(?:[?#]|$)/i.test(href);
}

function cxai_studyCardsFrame(doc) {
    if (!doc) return null;
    try {
        var named = doc.getElementById && doc.getElementById('iframe');
        if (named && String(named.tagName).toUpperCase() === 'IFRAME' && named.isConnected !== false) return named;
        var frames = doc.querySelectorAll ? Array.from(doc.querySelectorAll('iframe')) : [];
        var cards = frames.filter(function (frame) {
            var cardsPath = /\/knowledge\/cards(?:[?#/]|$)/i;
            return frame.isConnected !== false && (cardsPath.test(cxai_studyFrameSrc(frame)) ||
                cardsPath.test(cxai_studyDocumentHref(cxai_studyFrameDocument(frame))));
        });
        if (cards.length === 1) return cards[0];
    } catch (_) {}
    return null;
}

function cxai_captureStudyRoute(doc) {
    var owner = doc || (typeof document === 'undefined' ? null : document), topDoc = owner;
    try { if (typeof top !== 'undefined' && top.document) topDoc = top.document; } catch (_) {}
    var frame = cxai_studyCardsFrame(topDoc);
    if (!frame && owner && owner !== topDoc) {
        try { frame = owner.defaultView && owner.defaultView.frameElement || null; } catch (_) {}
    }
    var cards = frame ? cxai_studyFrameDocument(frame) : owner;
    return { owner: owner, ownerHref: cxai_studyDocumentHref(owner), topDoc: topDoc,
        topHref: cxai_studyDocumentHref(topDoc), frame: frame, frameSrc: cxai_studyFrameSrc(frame),
        cards: cards, cardsHref: cxai_studyDocumentHref(cards) };
}

function cxai_sameStudyRoute(first, second) {
    return !!first && !!second && first.owner === second.owner && first.ownerHref === second.ownerHref &&
        first.topDoc === second.topDoc && first.topHref === second.topHref && first.frame === second.frame &&
        first.frameSrc === second.frameSrc && first.cards === second.cards && first.cardsHref === second.cardsHref &&
        (!first.frame || first.frame.isConnected !== false);
}

function cxai_cardsReady(doc) {
    return !!doc && doc.readyState === 'complete' && /\/knowledge\/cards(?:[?#/]|$)/i.test(cxai_studyDocumentHref(doc)) && !!doc.body;
}

function cxai_cardsRouteReady(route) {
    if (!route || !cxai_cardsReady(route.cards)) return false;
    if (!route.frame || !route.frameSrc) return true;
    try {
        var source = new URL(route.frameSrc, route.topHref || route.cardsHref);
        var loaded = new URL(route.cardsHref);
        if (!/\/knowledge\/cards(?:\/|$)/i.test(source.pathname)) return false;
        return source.pathname === loaded.pathname && Array.from(source.searchParams).every(function (entry) {
            return loaded.searchParams.getAll(entry[0]).indexOf(entry[1]) >= 0;
        });
    } catch (_) { return false; }
}

function cxai_readCardsParams(doc) {
    if (!cxai_cardsReady(doc)) return null;
    try {
        var raw = cxai_getTaskParams(doc), params = raw && raw !== '$mArg' ? JSON.parse(raw) : null;
        return params && Array.isArray(params.attachments) ? params : null;
    } catch (_) { return null; }
}

function cxai_observeChapterCompletion(previous, route) {
    if (!cxai_cardsRouteReady(route)) return null;
    var doc = route && route.cards, data = cxai_readCardsParams(doc);
    if (!data || data.attachments.some(function (task) { return !cxai_taskIsAlreadyComplete(task); })) return null;
    try {
        if (doc.querySelector('.ans-attach-ct:not(.ans-job-finished), .ans-job-ct:not(.ans-job-finished)')) return null;
    } catch (_) { return null; }
    var key;
    try { key = JSON.stringify(data.attachments); } catch (_) { return null; }
    var same = previous && previous.key === key && cxai_sameStudyRoute(previous.route, route);
    return { route: route, key: key, count: same ? previous.count + 1 : 1 };
}

function cxai_cardsTaskInventory(attachments) {
    return JSON.stringify(attachments.map(function (entry) {
        return [cxai_taskModuleType(entry), cxai_taskIdentityValues(entry).sort()];
    }));
}

function cxai_chapterCanNavigate(route, proof) {
    if (!route || !cxai_sameStudyRoute(route, cxai_captureStudyRoute())) return false;
    if (!proof) return true;
    if (proof.kind === 'queue') {
        var data = cxai_readCardsParams(route.cards);
        return !!data && cxai_sameStudyRoute(_cxaiCardsQueueRoute, route) &&
            _cxaiCardsQueueInventory === proof.inventory && !!cxai_mlist && !cxai_mlist.length &&
            cxai_cardsTaskInventory(data.attachments) === proof.inventory;
    }
    var outcome = cxai_observeChapterCompletion(null, route);
    return !!outcome && outcome.key === proof.key;
}

function cxai_getActiveTaskScope() {
    return _cxaiActiveTaskScope && _cxaiActiveTaskScope.active() ? _cxaiActiveTaskScope : null;
}

function cxai_createTaskScope(task, dom) {
    if (!cxai_mlist || cxai_mlist[0] !== task || cxai_isPaused()) {
        return { task: task, active: function () { return false; } };
    }
    var node = dom && dom[0] || null;
    var route = cxai_captureStudyRoute();
    var frame = node && String(node.tagName).toUpperCase() === 'IFRAME' ? node : null;
    var frameSrc = cxai_studyFrameSrc(frame), ownerDoc = node && node.ownerDocument;
    var frameDoc = null, frameHref = '', cancelled = false, cleanups = new Set();
    if (_cxaiActiveTaskScope) _cxaiActiveTaskScope.cancel('replaced');
    var scope = { task: task, route: route, active: active, cancel: cancel, onCleanup: onCleanup,
        timeout: timeout, interval: interval, listen: listen };
    _cxaiActiveTaskScope = scope;

    function current() {
        if (cancelled || _cxaiActiveTaskScope !== scope || cxai_isPaused() ||
            !cxai_mlist || cxai_mlist[0] !== task || !cxai_sameStudyRoute(route, cxai_captureStudyRoute()) ||
            node && (node.isConnected === false || ownerDoc !== node.ownerDocument)) return false;
        if (frame) {
            var src = cxai_studyFrameSrc(frame);
            if (src !== frameSrc) {
                if (frameDoc || !cxai_isStudyPlaceholder(frameSrc) || cxai_isStudyPlaceholder(src)) return false;
                // The first real src can be assigned after the attachment appears.
                frameSrc = src;
            }
            var doc = cxai_studyFrameDocument(frame), href = cxai_studyDocumentHref(doc);
            if (frameDoc && (frameDoc !== doc || frameHref !== href)) return false;
            if (!frameDoc && doc && !cxai_isStudyPlaceholder(href)) {
                frameDoc = doc;
                frameHref = href;
            }
        }
        return true;
    }
    function active() {
        if (current()) return true;
        cancel('obsolete');
        return false;
    }
    function cancel(reason) {
        if (cancelled) return;
        cancelled = true;
        scope.reason = reason;
        if (_cxaiActiveTaskScope === scope) _cxaiActiveTaskScope = null;
        cleanups.forEach(function (fn) { try { fn(); } catch (_) {} });
        cleanups.clear();
    }
    function onCleanup(fn) {
        if (cancelled) {
            try { fn(); } catch (_) {}
        } else cleanups.add(fn);
        return function () { cleanups.delete(fn); };
    }
    function timeout(fn, ms) {
        if (!active()) return;
        var id = setTimeout(function () { stop(); if (active()) fn(); }, ms);
        var stop = onCleanup(function () { clearTimeout(id); });
        return id;
    }
    function interval(fn, ms) {
        if (!active()) return function () {};
        var id = setInterval(function () { if (active()) fn(); }, ms);
        var remove = onCleanup(function () { clearInterval(id); });
        return function () { clearInterval(id); remove(); };
    }
    function listen(target, type, fn) {
        if (!active() || !target || typeof target.addEventListener !== 'function') return function () {};
        var handler = function (event) { if (active()) fn.call(this, event); };
        target.addEventListener(type, handler);
        var remove = onCleanup(function () { target.removeEventListener(type, handler); });
        return function () { target.removeEventListener(type, handler); remove(); };
    }
    // A pause in the top-level panel may come from a different script sandbox.
    if (active()) {
        var monitor = setInterval(active, 250);
        onCleanup(function () { clearInterval(monitor); });
    }
    return scope;
}

function cxai_cancelStudyTaskLifecycle() {
    _cxaiTaskNavigationEpoch++;
    if (typeof _cxaiStudyChapterConfirmation !== 'undefined' && _cxaiStudyChapterConfirmation) _cxaiStudyChapterConfirmation.cancel();
    if (_cxaiActiveTaskScope) _cxaiActiveTaskScope.cancel('stopped');
    if (_cxaiTaskAdvanceTimer != null) clearTimeout(_cxaiTaskAdvanceTimer);
    if (_cxaiStudyNavigationTimer != null) clearTimeout(_cxaiStudyNavigationTimer);
    _cxaiTaskAdvanceTimer = _cxaiStudyNavigationTimer = null;
    if (_cxaiStudyNavigationRequest && typeof _cxaiStudyNavigationRequest.cancel === 'function') _cxaiStudyNavigationRequest.cancel();
    _cxaiStudyNavigationRequest = null;
    _cxaiInitPending = false;
}

function cxai_scheduleTaskAdvance(route, nextTask) {
    if (_cxaiTaskAdvanceTimer != null) return;
    var epoch = _cxaiTaskNavigationEpoch;
    _cxaiTaskAdvanceTimer = setTimeout(function () {
        _cxaiTaskAdvanceTimer = null;
        if (epoch !== _cxaiTaskNavigationEpoch || cxai_isPaused() || !cxai_sameStudyRoute(route, cxai_captureStudyRoute())) return;
        if (!cxai_mlist || (cxai_mlist[0] || null) !== nextTask) return;
        cxai_missonStart();
    }, 5000);
}

function cxai_watchCardsChapter() {
    var previous = cxai_captureStudyRoute(), wasPaused = cxai_isPaused(), waitForRoute = false;
    setInterval(function () {
        var route = cxai_captureStudyRoute(), paused = cxai_isPaused();
        if (!cxai_sameStudyRoute(previous, route)) {
            previous = route;
            cxai_cancelStudyTaskLifecycle();
            _cxaiCardsQueueRoute = null;
            _cxaiCardsQueueInventory = null;
            cxai_mlist = _domList = null;
            waitForRoute = true;
        }
        if (!paused && (waitForRoute || wasPaused) && route.cards === document && cxai_cardsRouteReady(route)) {
            waitForRoute = false;
            if (_cxaiCardsQueueRoute && cxai_mlist && cxai_mlist.length) cxai_missonStart();
            else cxai_startCardsPage();
        }
        if (paused && !wasPaused) cxai_cancelStudyTaskLifecycle();
        wasPaused = paused;
    }, 750);
    if (typeof window !== 'undefined' && window.addEventListener) {
        window.addEventListener('pagehide', cxai_cancelStudyTaskLifecycle);
    }
}

function cxai_startCardsPage() {
    if (_cxaiInitPending || cxai_isPaused() || cxai_getActiveTaskScope() ||
        _cxaiTaskAdvanceTimer != null || _cxaiStudyNavigationTimer != null || _cxaiStudyNavigationRequest) return;
    var init = {}, startedAt = Date.now(), empty = null;
    var startingRoute = cxai_captureStudyRoute();
    _cxaiInitPending = init;
    function clearInit() { if (_cxaiInitPending === init) _cxaiInitPending = false; }
    function retryOrRetain(message) {
        if (Date.now() - startedAt < 15000) setTimeout(startWhenReady, 500);
        else { clearInit(); cxai_logger(message + '，已保留当前章节；请检查后重试', 'red'); }
    }
    function startWhenReady() {
        if (_cxaiInitPending !== init) return;
        var route = cxai_captureStudyRoute();
        if (cxai_isPaused() || !cxai_sameStudyRoute(startingRoute, route)) { clearInit(); return; }
        var parsedParams = route.cards === document && cxai_cardsRouteReady(route) && cxai_readCardsParams(document);
        if (!parsedParams) { retryOrRetain('章节任务参数未加载或格式异常'); return; }
        if (!parsedParams.attachments.length) {
            empty = cxai_observeChapterCompletion(empty, route);
            if (!empty || empty.count < 3) { retryOrRetain('无法确认章节为空'); return; }
            clearInit();
            _cxaiCardsQueueRoute = route;
            _cxaiCardsQueueInventory = cxai_cardsTaskInventory(parsedParams.attachments);
            cxai_mlist = [];
            _domList = [];
            cxai_logger('已确认本页无任务，准备切换页面', 'blue');
            cxai_toNext(route, { kind: 'empty', key: empty.key });
            return;
        }
        empty = null;
        var records = cxai_collectTaskFrameRecords();
        var inlineNodes = Array.prototype.slice.call(document.querySelectorAll('.knowledge-graph, .knowledge-graph-content, [data-module="knowledgeGraph"], [data-module="knowledge_graph"]'));
        var inlineRoots = inlineNodes.filter(function (node) { return !inlineNodes.some(function (other) { return other !== node && other.contains(node); }); });
        var inlineTaskCount = parsedParams.attachments.filter(function (task) { var type = cxai_taskModuleType(task); return type === 'knowledgeGraph' || type === 'knowledge_graph'; }).length;
        var mapping = cxai_matchTaskFrames(parsedParams.attachments, records);
        var hasUnresolved = mapping.some(function (entry) {
            var type = cxai_taskModuleType(entry.task);
            if (type === 'workid' && localStorage.getItem('cxaiSetting.searchEnabled') === 'false') return false;
            if (entry.record || cxai_taskIsAlreadyComplete(entry.task)) return false;
            if (type === 'knowledgeGraph' || type === 'knowledge_graph') return inlineRoots.length !== 1 || inlineTaskCount !== 1;
            return ['insertimage', 'insertanswerquestion', 'insertshare', 'insertquestion', 'insertdiscuss', 'insertsubject'].indexOf(type) < 0;
        });
        if (hasUnresolved && Date.now() - startedAt < 15000) { setTimeout(startWhenReady, 500); return; }
        clearInit();
        _cxaiCardsQueueRoute = route;
        _cxaiCardsQueueInventory = cxai_cardsTaskInventory(parsedParams.attachments);
        cxai_mlist = parsedParams.attachments.slice();
        _defaults = parsedParams.defaults || {};
        _domList = mapping.map(function (entry) {
            var node = entry.record ? $(entry.record.frame) : $();
            if (!entry.record) {
                var type = cxai_taskModuleType(entry.task);
                node._cxaiTaskMissing = true;
                node._cxaiTaskCompleted = cxai_taskIsAlreadyComplete(entry.task);
                if ((type === 'knowledgeGraph' || type === 'knowledge_graph') && inlineRoots.length === 1 && inlineTaskCount === 1) {
                    node = $(inlineRoots[0]); node._cxaiInlineKnowledgeGraph = true;
                }
            }
            return node;
        });
        cxai_missonStart();
    }
    startWhenReady();
}

if (_l.pathname.includes('/mycourse/studentstudy')) {
    try { cxai_showBox() } catch(e) { console.warn('[AI智脑Pro] cxai_showBox 异常:', e.message) }
    var _topDoc;
    try { _topDoc = top.document; } catch (_) { _topDoc = document; }
    // 清理占位消息（仅面板 log-panel）
    var el = _topDoc.getElementById('cxai-log-panel');
    if (el) {
        var placeholder = el.querySelector('.cxai-log-msg');
        if (placeholder && placeholder.textContent.indexOf('等待题目加载') !== -1) {
            placeholder.parentElement.remove();
        }
    }
    var logPanel = _topDoc.getElementById('cxai-log-panel');
    if (logPanel) {
        var initLine = _topDoc.createElement('div');
        initLine.className = 'cxai-log-line';
        initLine.innerHTML = '<span class="cxai-log-time">' + new Date().toLocaleTimeString() + '</span><span class="cxai-log-msg info">初始化完毕！</span>';
        logPanel.appendChild(initLine);
    }
    cxai_setupAntiSleep()
    cxai_setupAutoRefresh()

    // Wait for a stable, still-empty course shell rather than racing an iframe load.
    var _cxaiInitialStudyRoute = cxai_captureStudyRoute();
    setTimeout(function () {
        var route = cxai_captureStudyRoute();
        if (!cxai_isStudyNavigationEnabled() || cxai_isPaused() || !cxai_sameStudyRoute(_cxaiInitialStudyRoute, route) ||
            route.frameSrc && !/^about:blank(?:[?#]|$)/i.test(route.frameSrc) ||
            route.cards && route.cards !== document && !/^about:blank(?:[?#]|$)/i.test(route.cardsHref)) return;
        if (cxai_clickFirstUnfinishedChapter()) cxai_logger('已自动打开第一个未完成章节', 'green');
    }, 2000);
    // The cards script owns empty-chapter detection and navigation; the shell must not race its queue.

} else if (_l.pathname.includes('/knowledge/cards')) {
    cxai_setupAntiSleep();
    try { cxai_showBox() } catch(e) { console.warn('[AI智脑Pro] cxai_showBox 异常:', e.message) }
    cxai_watchCardsChapter();
    cxai_startCardsPage();
} else if (_l.pathname.includes('/exam/test/reVersionTestStartNew')) {
    try { cxai_showBox() } catch(e) { console.warn('[AI智脑Pro] cxai_showBox 异常:', e.message) }
    cxai_waitForJQueryElement('.mark_table .whiteDiv').then(function () { cxai_missonExam() }).catch(function(e){console.warn("[AI智脑Pro] Promise异常:",e.message)});
} else if (_l.pathname.includes('/mooc2/exam/preview')) {
    try { cxai_showBox() } catch(e) { console.warn('[AI智脑Pro] cxai_showBox 异常:', e.message) }
    cxai_waitForJQueryElement('.mark_table .questionLi').then(function () { cxai_missonExamPreview() }).catch(function(e){console.warn("[AI智脑Pro] Promise异常:",e.message)});
} else if (_l.pathname.includes('/mooc2/work/dowork')) {
    try { cxai_showBox() } catch(e) { console.warn('[AI智脑Pro] cxai_showBox 异常:', e.message) }
    cxai_waitForJQueryElement('.mark_table form').then(function () { cxai_missonHomeWork() }).catch(function(e){console.warn("[AI智脑Pro] Promise异常:",e.message)});
} else if (_l.pathname.includes('/work/phone/doHomeWork')) {
    var _oldal = cxai_w.alert
    cxai_w.alert = function (msg) {
        if (msg === '保存成功') {
            return;
        }
        return _oldal(msg)
    }
    var _oldcf = cxai_w.confirm
    cxai_w.confirm = function (msg) {
        if (msg.includes('确认提交') || msg.includes('未做完')) {
            return true
        }
        return _oldcf(msg)
    }
} else if (_l.pathname.includes('/page/quiz/stu/answerQuestion')) {
    // 随堂练习 / 章节测验页面
    try { cxai_showBox() } catch(e) { console.warn('[AI智脑Pro] cxai_showBox 异常:', e.message) }
    cxai_waitForJQueryElement('.question-item', 30000).then(function () {
        cxai_missonQuizPractice()
    }).catch(function(e){ console.warn('[AI智脑Pro] 随堂练习页等待超时:', e.message) });
} else if (_l.pathname.includes('/mooc2/exam/exam-list')) {
    // Swal.fire('学习通AI助手提示', '注意：请谨慎使用脚本考试，开始考试之前请确保该账号已激活脚本。', 'info')
} else if (_l.pathname === '/mycourse/stu') {
    cxai_checkBrowser()
} else {
    // console.log(_l.pathname)
}


// ═══════════════════════════════════════════════════════════════════════════════
//  § 4. 答案匹配引擎
//  单选/多选匹配、字母索引、数字索引、去标点匹配、模糊相似度、判断题解析
// ═══════════════════════════════════════════════════════════════════════════════

// 统一多选点击：取消非目标 → 选中目标 → 验证 + 补选
// optionsElems: jQuery选项元素数组, indices: 要点击的索引数组
// clickFn(idx): 点击函数, verifyFn(idx): 验证是否已选中的函数
function cxai_advancedRoot(item) {
    return item && item.nodeType === 1 ? item : item && item[0];
}


function cxai_readQuestionTypeLabel(value) {
    var names = {
        单选题: 0, 单项选择题: 0, 单选: 0, 选择题: 0,
        多选题: 1, 多项选择题: 1, 多选: 1, 填空题: 2, 填空: 2,
        判断题: 3, 是非题: 3, 判断: 3,
        简答题: 4, 简答: 4, 问答题: 4, 名词解释: 4, 论述题: 4, 论述: 4,
        计算题: 4, 计算: 4, 分录题: 4, 资料题: 4, 作图题: 4, 其他: 4, 其它: 4,
        阅读理解: 4, 阅读: 4, 阅读题: 4, 理解题: 4, 完形填空: 4, 完形: 4, 综合题: 4, 材料题: 4,
        写作题: 5, 写作: 5, 翻译题: 6, 翻译: 6,
        连线题: 11, 匹配题: 11, 排序题: 13, 编程题: 17, 程序设计题: 17, 代码题: 17,
        共用选项题: 20, 共用选项: 20, 选词填空: 24, 选词填空题: 24
    };
    var text = String(value == null ? '' : value).replace(/\u00a0/g, ' ').trim();
    if (Object.prototype.hasOwnProperty.call(names, text)) return { type: names[text], typeName: text };
    text = text.replace(/^\d+\s*[.．、]\s*/, '');
    var label = text.match(/^[\[【（(]\s*([^\]】）)]+)[\]】）)]/);
    if (!label) return null;
    var name = label[1].split(/[,，]/)[0].trim();
    return Object.prototype.hasOwnProperty.call(names, name) ? { type: names[name], typeName: name } : null;
}

function cxai_advancedQuestionId(root) {
    var field = root.querySelector('input[name="questionId"], input.questionId, .questionId');
    var value = String(field && field.value || root.getAttribute('data-question-id') || root.getAttribute('data-questionid') || '').trim();
    if (/^\d+$/.test(value)) return value;
    var wrap = root.querySelector('.fillBlanksChoose[data], .line_answer[data], .orderSelect[data]');
    value = String(wrap && wrap.getAttribute('data') || '').trim();
    if (/^\d+$/.test(value)) return value;
    value = String(root.getAttribute('data') || '').trim();
    var isChapterType = root.matches && root.matches('.TiMu') && Number(value) <= 30;
    if (/^\d+$/.test(value) && !isChapterType) return value;
    var suffix = String(root.getAttribute('id') || '').match(/(?:sigleQuestionDiv_|question|timu)[_-]?(\d+)$/i);
    return suffix ? suffix[1] : '';
}

function cxai_detectAdvancedType(item, meta) {
    var root = cxai_advancedRoot(item);
    if (!root || typeof root.querySelectorAll !== 'function') return null;
    function own(selector) {
        return Array.from(root.querySelectorAll(selector)).filter(function (node) {
            var parent = node.closest && node.closest('.reading_answer, .filling_answer, .reader_answer, .readCompreHensionItem, [class*="clozeTextItem"]');
            return !parent || parent === root || !root.contains(parent);
        });
    }
    var codes = [11, 13, 17, 20, 24], raw = [];
    ['qtype', 'data-qtype', 'answertype'].forEach(function (key) { raw.push(root.getAttribute(key)); });
    if (root.matches && root.matches('.TiMu')) {
        var chapterType = String(root.getAttribute('data') || '').trim();
        if (/^\d+$/.test(chapterType) && Number(chapterType) <= 30) raw.push(chapterType);
    }
    own('input[name^="answertype"], input[id^="answertype"], input[name^="type"], input[name="readCompreHension-childType"]').forEach(function (node) {
        if (/^(?:answertype\d*|type\d+|readCompreHension-childType)$/i.test(node.name || node.id || '')) raw.push(node.value);
    });
    var qid = cxai_advancedQuestionId(root);
    if (/^\d+$/.test(qid) && root.ownerDocument) {
        ['answertype' + qid, 'type' + qid].forEach(function (key) {
            var fields = root.ownerDocument.getElementsByName ? root.ownerDocument.getElementsByName(key) : [];
            Array.from(fields).forEach(function (field) { raw.push(field.value); });
            var byId = root.ownerDocument.getElementById && root.ownerDocument.getElementById(key);
            if (byId) raw.push(byId.value);
        });
    }
    var code = raw.map(function (v) { return /^\d+$/.test(String(v == null ? '' : v).trim()) ? Number(v) : NaN; }).find(function (v) { return Number.isFinite(v); });
    if (code !== undefined) return codes.indexOf(code) === -1 ? null : code;
    var labels = [meta && meta.typeName, root.getAttribute('typename')];
    own('.read_type, .colorShallow, .Py-m1-title, .newZy_TItle, .Zy_TItle').forEach(function (label) { labels.push(label.textContent); });
    for (var i = 0; i < labels.length; i++) {
        var parsed = cxai_readQuestionTypeLabel(labels[i]);
        if (parsed) return codes.indexOf(parsed.type) === -1 ? null : parsed.type;
    }
    if (own('.fillBlanksChoose').length) return 24;
    if (own('.bTypeWrap').length) return 20;
    if (own('.CodeMirror, .ace_editor, .monaco-editor').length) return 17;
    return null;
}

function cxai_parseAdvancedSequence(answer, count) {
    var text = String(answer == null ? '' : answer).trim();
    var parts;
    if (/^```(?:json)?\s*[\r\n]/i.test(text)) text = text.replace(/^```(?:json)?\s*[\r\n]/i, '').replace(/\s*```$/, '').trim();
    if (/^\[/.test(text)) {
        try {
            var parsed = JSON.parse(text);
            if (Array.isArray(parsed) && parsed.every(function (v) { return typeof v === 'string' || typeof v === 'number' && isFinite(v); })) parts = parsed.map(String);
        } catch (_) {}
    }
    if (!parts) {
        if (count === 1) parts = [text];
        else if (/[|¦#\r\n]/.test(text)) parts = text.split(/[|¦#]|\r?\n/);
        else if (/^[A-Za-z0-9]+(?:\s*[,，、;；]\s*[A-Za-z0-9]+)+$/.test(text)) parts = text.split(/\s*[,，、;；]\s*/);
        else if (/^[A-Z]+$/.test(text) && text.length === count) parts = text.split('');
    }
    if (!parts || parts.length !== count) throw new Error('高级题型答案数量与控件数量不一致');
    parts = parts.map(function (part) { return String(part).trim(); });
    if (parts.some(function (part) { return !part; })) throw new Error('高级题型存在空答案');
    return parts;
}

function cxai_advancedResolveChoice(choices, answer) {
    var value = String(answer == null ? '' : answer).trim();
    var byKey = choices.filter(function (choice) { return choice.key.toUpperCase() === value.toUpperCase(); });
    if (byKey.length === 1) return byKey[0];
    var byText = choices.filter(function (choice) { return choice.text === value; });
    if (byText.length === 1) return byText[0];
    throw new Error('高级题型答案不能唯一匹配备选项');
}

function cxai_advancedSequencePlan(rows, parts, preserveExisting, unique) {
    if (parts.length !== rows.length) throw new Error('高级题型答案数量不完整');
    var result = rows.map(function (row, index) {
        var answer = preserveExisting && row.read() ? row.read() : parts[index];
        return cxai_advancedResolveChoice(row.choices, answer);
    });
    if (unique && new Set(result.map(function (choice) { return choice.key; })).size !== result.length) throw new Error('排序答案出现重复选项');
    return result;
}

function cxai_advancedEmit(node) {
    var win = node.ownerDocument && node.ownerDocument.defaultView;
    if (!win || !win.Event || !node.dispatchEvent) return;
    node.dispatchEvent(new win.Event('input', { bubbles: true }));
    node.dispatchEvent(new win.Event('change', { bubbles: true }));
}

function cxai_advancedWaitFor(test, message, timeout) {
    return new Promise(function (resolve, reject) {
        var end = Date.now() + (timeout || 2000);
        function check() {
            try { if (test()) return resolve(true); } catch (_) {}
            if (Date.now() >= end) return reject(new Error(message));
            setTimeout(check, 50);
        }
        check();
    });
}

function cxai_advancedUnpaused(root) {
    return new Promise(function (resolve, reject) {
        function check() {
            if (root.isConnected === false) return reject(new Error('题目页面已切换，已取消旧题写入'));
            if (typeof cxai_isPaused === 'function' && cxai_isPaused()) return setTimeout(check, 300);
            resolve();
        }
        check();
    });
}

function cxai_getTextEditorAdapters(item) {
    var root = cxai_advancedRoot(item);
    if (!root) return [];
    var win = root.ownerDocument.defaultView, adapters = [];
    function addWidget(node, editor, save, isReadOnly) {
        if (!editor || typeof editor.getValue !== 'function' || typeof editor.setValue !== 'function' || isReadOnly) return;
        adapters.push({
            node: node,
            get: function () { return String(editor.getValue()); },
            set: async function (value) { editor.setValue(value); if (save) save(); return String(editor.getValue()) === value; }
        });
    }
    Array.from(root.querySelectorAll('.CodeMirror, .ace_editor, .monaco-editor')).forEach(function (node) {
        try {
            if (node.CodeMirror) {
                var cm = node.CodeMirror;
                addWidget(node, cm, function () { if (cm.save) cm.save(); }, cm.getOption && cm.getOption('readOnly'));
            } else if (node.classList.contains('ace_editor') && win.ace && typeof win.ace.edit === 'function') {
                var ace = win.ace.edit(node);
                addWidget(node, ace, null, ace.getReadOnly && ace.getReadOnly());
            } else if (node.classList.contains('monaco-editor') && win.monaco && win.monaco.editor && typeof win.monaco.editor.getEditors === 'function') {
                var editor = win.monaco.editor.getEditors().find(function (candidate) { return candidate.getDomNode() === node; });
                addWidget(node, editor, null, editor && editor.getRawOptions && editor.getRawOptions().readOnly);
            }
        } catch (_) {}
    });
    if (adapters.length) return adapters;
    Array.from(root.querySelectorAll('textarea')).filter(function (node) {
        return !node.disabled && !node.readOnly && !node.closest('.CodeMirror, .ace_editor, .monaco-editor');
    }).forEach(function (node) {
        var ue = null, instances = win.UE && win.UE.instants || {};
        var identifiers = [node.id, node.name, node.id && 'ananas-editor-' + node.id].filter(Boolean);
        Object.keys(instances).some(function (key) {
            var candidate = instances[key];
            if (candidate && (candidate.textarea === node || identifiers.indexOf(key) !== -1 || identifiers.indexOf(candidate.key) !== -1 || identifiers.indexOf(candidate.id) !== -1)) { ue = candidate; return true; }
            return false;
        });
        if (!ue && win.UE && typeof win.UE.getEditor === 'function' && /^answerEditor/.test(node.name || '')) {
            try { ue = win.UE.getEditor(node.name); } catch (_) {}
        }
        adapters.push({
            node: node,
            get: function () { return String(ue && ue.getContentTxt ? ue.getContentTxt() : node.value || ''); },
            set: async function (value) {
                if (ue) {
                    if (ue.isReady === false && typeof ue.ready === 'function') {
                        await new Promise(function (resolve, reject) {
                            var timer = setTimeout(function () { reject(new Error('UEditor 初始化超时')); }, 10000);
                            ue.ready(function () { clearTimeout(timer); resolve(); });
                        });
                    }
                    var escaped = value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
                    ue.setContent('<p style="white-space:pre-wrap">' + escaped.replace(/\r?\n/g, '<br>') + '</p>');
                }
                var descriptor = win.HTMLTextAreaElement && Object.getOwnPropertyDescriptor(win.HTMLTextAreaElement.prototype, 'value');
                if (descriptor && descriptor.set) descriptor.set.call(node, value); else node.value = value;
                cxai_advancedEmit(node);
                var actual = String(ue && ue.getContentTxt ? ue.getContentTxt() : node.value);
                return actual.replace(/\r\n/g, '\n').trimEnd() === value.replace(/\r\n/g, '\n').trimEnd();
            }
        });
    });
    if (!adapters.length) {
        Array.from(root.querySelectorAll('[contenteditable="true"][role="textbox"], .answer [contenteditable="true"], .stem_answer [contenteditable="true"]')).forEach(function (node) {
            adapters.push({ node: node, get: function () { return node.textContent; }, set: async function (value) { node.textContent = value; cxai_advancedEmit(node); return node.textContent === value; } });
        });
    }
    return adapters;
}

function cxai_advancedQuestionText(root, meta) {
    if (meta && meta.question) return String(meta.question);
    var heading = root.querySelector('.fontLabel, h3.mark_name, .Zy_TItle > div, .Py-m1-title, .reader_answer_tit, .mark_name');
    return String(heading ? heading.textContent : root.textContent || '').trim();
}

function cxai_advancedSelected(node) {
    return !!node && (node.getAttribute('aria-checked') === 'true' || /(?:^|\s)(?:check_answer(?:_dx)?|selected|active)(?:\s|$)/.test(node.className || ''));
}

function cxai_advancedRows(root, type) {
    if (type === 20) {
        var shared = [];
        Array.from(root.querySelectorAll('.bTypeWrap > .stem_answer > .clearfix')).forEach(function (node) {
            var label = node.querySelector('span'), body = node.querySelector('div');
            var key = label ? label.textContent.replace(/[、.．\s]+/g, '') : '';
            if (key) shared.push({ key: key, text: String(body ? body.textContent : '').trim() });
        });
        return Array.from(root.querySelectorAll('.bTypeWrap .B-answer-ct')).map(function (row) {
            var choices = Array.from(row.querySelectorAll('.B-answerCon span[data]')).map(function (node) {
                var key = String(node.getAttribute('data') || '').trim();
                var option = shared.find(function (candidate) { return candidate.key === key; });
                return { key: key, text: String(option ? option.text : node.textContent || '').trim(), node: node };
            }).filter(function (choice) { return choice.key; });
            return { choices: choices, read: function () { var selected = choices.filter(function (choice) { return cxai_advancedSelected(choice.node); }); return selected.length === 1 ? selected[0].key : ''; }, write: function (choice) { if (!cxai_advancedSelected(choice.node)) choice.node.click(); } };
        });
    }
    if (type === 24) {
        var wordChoices = Array.from(root.querySelectorAll('.fillBlanksChoose .blanksBox span[data-choose-name]')).map(function (node) {
            var body = node.cloneNode(true); Array.from(body.querySelectorAll('i')).forEach(function (icon) { icon.remove(); });
            return { key: String(node.getAttribute('data-choose-name') || '').trim(), text: body.textContent.trim() };
        }).filter(function (choice) { return choice.key; });
        return Array.from(root.querySelectorAll('.fillBlanksChoose .textTarget')).map(function (node) {
            return { choices: wordChoices, read: function () { return String(node.getAttribute('data-choose-name') || '').trim(); }, write: function (choice) { node.textContent = choice.text; node.setAttribute('data-choose-name', choice.key); node.setAttribute('draggable', 'true'); } };
        });
    }
    var boxes = Array.from(root.querySelectorAll('.line_answer select, .sort_answer select, .sortQuesSelect select, .line_answer_ct select, .orderSelect select'));
    if (!boxes.length) boxes = Array.from(root.querySelectorAll('.line_answer_ct .selectBox, .orderSelect .selectBox, .order_box, .thirdUlList .dept_select'));
    boxes = boxes.filter(function (node, index, all) { return !all.some(function (other) { return other !== node && node.contains(other); }); });
    return boxes.map(function (box) {
        var native = box.tagName === 'SELECT';
        var choices = Array.from(box.querySelectorAll(native ? 'option[value]' : 'li[data]')).filter(function (node) { return !node.disabled; }).map(function (node) {
            return { key: String(native ? node.value : node.getAttribute('data') || '').trim(), text: String(node.textContent || '').trim(), node: node };
        }).filter(function (choice) { return choice.key && choice.key !== '-'; });
        return {
            choices: choices,
            read: function () { if (native) return String(box.value || '').replace(/^-$|^$/, ''); var selected = box.querySelector('p span[value]'); return selected ? String(selected.getAttribute('value') || '').replace(/^-$|^$/, '') : ''; },
            write: function (choice) { if (native) { box.value = choice.key; cxai_advancedEmit(box); } else { (choice.node.querySelector('a') || choice.node).click(); } }
        };
    });
}

async function cxai_answerAdvancedQuestion(root, type, meta) {
    var names = { 11: '连线题', 13: '排序题', 17: '编程题', 20: '共用选项题', 24: '选词填空' };
    var question = cxai_advancedQuestionText(root, meta);
    var pageItems = String(root.innerText || root.textContent || '').trim();
    if (type !== 17 && pageItems && pageItems !== question) question += '\n页面项目与分组内容：\n' + pageItems;
    if (!question) throw new Error('未找到高级题型题干');
    if (type === 17) {
        var editors = cxai_getTextEditorAdapters(root);
        if (editors.length !== 1) throw new Error('未找到唯一可写入的编程编辑器，请手动检查');
        if (!cxai_isRedoMode() && String(editors[0].get()).trim()) return true;
        var code = await cxai_getAnswer(4, cxai_buildPrompt({ type: names[type], question: question, answer_format: '只返回符合题目要求的完整代码，不要Markdown围栏或解释；保留全部缩进、空行和换行。', preserveWhitespace: true }));
        code = String(code == null ? '' : code).replace(/^\s*```[^\r\n]*\r?\n/, '').replace(/\r?\n```\s*$/, '');
        if (!code.trim()) throw new Error('编程题没有返回代码');
        if (localStorage.getItem('cxaiSetting.goodStudent') === 'true') {
            if (typeof cxai_markQuestionFailed === 'function') cxai_markQuestionFailed();
            cxai_logger('编程题答案（仅展示，等待手动填写）：\n' + code, 'blue');
            return { manual: true };
        }
        await cxai_advancedUnpaused(root);
        try {
            if (!await editors[0].set(code)) throw new Error('编程答案写入校验失败');
        } catch (error) {
            throw typeof cxai_unverifiedAnswerWrite === 'function' ? cxai_unverifiedAnswerWrite(error) : error;
        }
        return true;
    }
    var rows = cxai_advancedRows(root, type);
    if (!rows.length || rows.some(function (row) { return !row.choices.length; })) throw new Error('未找到完整的高级题型答题控件，请手动检查');
    var preserve = !cxai_isRedoMode();
    if (preserve && rows.every(function (row) { return !!row.read(); })) return true;
    var win = root.ownerDocument.defaultView;
    var qid = cxai_advancedQuestionId(root);
    if (type === 24 && (!qid || typeof win.getFillinBlanksDataForQuestion !== 'function')) throw new Error('缺少选词填空保存接口，已保留当前答案');
    if (type === 11 && typeof win.setConnLineAnswer === 'function' && win.setConnLineAnswer.length > 0 && !qid) throw new Error('未找到连线题保存编号，已保留当前答案');
    if (type === 13 && typeof win.setSortQuesAnswer !== 'function' && typeof win.setSortAnswer === 'function' && !qid) throw new Error('未找到排序题保存编号，已保留当前答案');
    var options = rows.map(function (row, index) { return '第' + (index + 1) + '个位置: ' + row.choices.map(function (choice) { return choice.key + '=' + choice.text; }).join('; '); });
    var answer = await cxai_getAnswer(4, cxai_buildPrompt({ type: names[type], question: question, options: options, answer_format: '按页面项目顺序返回恰好' + rows.length + '个备选项值，使用JSON字符串数组，例如["A","B"]。只返回数组；不得重复排序选项，不要解释。' }));
    var parts = cxai_parseAdvancedSequence(answer, rows.length);
    var plan = cxai_advancedSequencePlan(rows, parts, preserve, type === 13);
    if (localStorage.getItem('cxaiSetting.goodStudent') === 'true') {
        if (typeof cxai_markQuestionFailed === 'function') cxai_markQuestionFailed();
        cxai_logger('高级题型答案（仅展示，等待手动填写）：' + JSON.stringify(plan.map(function (choice) { return choice.key; })), 'blue');
        return { manual: true };
    }
    await cxai_advancedUnpaused(root);
    try {
        for (var i = 0; i < rows.length; i++) {
            if (preserve && rows[i].read()) continue;
            rows[i].write(plan[i]);
            await cxai_advancedWaitFor(function (row, key) { return function () { return row.read().toUpperCase() === key.toUpperCase(); }; }(rows[i], plan[i].key), '高级题型选项写入后未通过校验');
        }
        if (rows.some(function (row, index) { return row.read().toUpperCase() !== plan[index].key.toUpperCase(); })) {
            throw new Error('高级题型控件的最终状态未能确认');
        }
    } catch (error) {
        throw typeof cxai_unverifiedAnswerWrite === 'function' ? cxai_unverifiedAnswerWrite(error) : error;
    }
    if (type === 24) win.getFillinBlanksDataForQuestion(qid);
    else if (type === 11 && typeof win.setConnLineAnswer === 'function') { if (win.setConnLineAnswer.length) win.setConnLineAnswer(qid); else win.setConnLineAnswer(); }
    else if (type === 13 && typeof win.setSortQuesAnswer === 'function') win.setSortQuesAnswer();
    else if (type === 13 && typeof win.setSortAnswer === 'function') win.setSortAnswer(qid);
    return true;
}

function cxai_handleAdvancedQuestion(item, meta, onDone) {
    var root = cxai_advancedRoot(item), type = cxai_detectAdvancedType(item, meta);
    if (type === null) return false;
    if (root._cxaiAdvancedPending) return true;
    root._cxaiAdvancedPending = true;
    cxai_trackQuestion({ index: meta && meta.index != null ? meta.index : null, total: meta && meta.total || null, typeName: ({ 11: '连线题', 13: '排序题', 17: '编程题', 20: '共用选项题', 24: '选词填空' })[type], questionText: cxai_advancedQuestionText(root, meta) }, root);
    Promise.resolve().then(function () { return cxai_answerAdvancedQuestion(root, type, meta || {}); }).then(function (result) {
        root._cxaiAdvancedPending = false;
        if (!result || !result.manual) {
            if (typeof cxai_answerStage === 'function') cxai_answerStage('verified', '高级题型控件已核对');
            cxai_logger('高级题型答案已处理并校验', 'green');
        }
        if (typeof onDone === 'function') onDone(!(result && result.manual));
    }, function (error) {
        root._cxaiAdvancedPending = false;
        if (typeof cxai_markQuestionFailed === 'function') cxai_markQuestionFailed(error && error.message || '高级题型处理失败，请手动检查', error);
        else cxai_logger(error && error.message || '高级题型处理失败，请手动检查', 'red');
        if (typeof onDone === 'function') onDone(false);
    });
    return true;
}


function cxaiClickOptions(optionsElems, indices, clickFn, verifyFn) {
    if (!indices || indices.length === 0) return;
    var CLICK_INTERVAL = 600; // 每个选项间隔600ms
    var delay = 300;

    // 构建目标索引集合
    var targetSet = {};
    for (var s = 0; s < indices.length; s++) targetSet[indices[s]] = true;

    // 第零轮：取消非目标选项的已选状态（解决用户已全选但AI答案更少的问题）
    for (var d = 0; d < optionsElems.length; d++) {
        if (!targetSet[d] && verifyFn(d)) {
            (function(idx, dly) {
                setTimeout(function() { clickFn(idx); }, dly);
            })(d, delay);
            delay += CLICK_INTERVAL;
        }
    }

    // 第一轮：错开点击目标选项
    for (var i = 0; i < indices.length; i++) {
        (function(idx, dly) {
            setTimeout(function() { clickFn(idx); }, dly);
        })(indices[i], delay + i * CLICK_INTERVAL);
    }

    // 第二轮：验证 + 补选（在所有点击完成后执行）
    var verifyDelay = delay + indices.length * CLICK_INTERVAL + 500;
    setTimeout(function() {
        var missed = [];
        for (var j = 0; j < indices.length; j++) {
            if (!verifyFn(indices[j])) missed.push(indices[j]);
        }
        if (missed.length === 0) {
            console.log('[AI智脑Pro] 多选点击验证通过，' + indices.length + '个选项全部选中');
        } else {
            console.log('[AI智脑Pro] 多选点击验证：' + missed.length + '个选项未选中，补选中...');
            for (var k = 0; k < missed.length; k++) {
                (function(idx2, delay2) {
                    setTimeout(function() { clickFn(idx2); }, delay2);
                })(missed[k], k * 500);
            }
        }
    }, verifyDelay);
}


// 选择题只接受完整的答案格式；不再从任意英文单词中提取字母。
function cxai_choiceBody(answer) {
    var text = String(answer == null ? '' : answer).trim().replace(/[\uFF01-\uFF5E]/g, function (letter) { return String.fromCharCode(letter.charCodeAt(0) - 65248); });
    var conclusion = text.match(/(?:最终答案|正确答案|参考答案|答案|结论|answer)\s*(?:是|为|[:：])+\s*([^\r\n]+)\s*$/i);
    return conclusion ? conclusion[1].trim() : text;
}

function cxai_choiceText(text, preserveCase) {
    var value = String(text == null ? '' : text)
        .replace(/[\uFF01-\uFF5E]/g, function (letter) { return String.fromCharCode(letter.charCodeAt(0) - 65248); })
        .replace(/^\s*[A-Z]\s*[.、．:：)）]\s*/, '')
        .replace(/^["'“”‘’]+|["'“”‘’]+$/g, '')
        .replace(/[\s\u3000\u200b-\u200d\ufeff]/g, '');
    // 小数点、比较符和程序符号有语义，不应当作排版标点删除。
    return preserveCase === true ? value : value.toLowerCase();
}

function cxai_choiceIsExplanation(text) {
    return /正确|错误|不对|不是|不能|不应|不选|排除|因为|因此|所以|解析|分析|理由|because|\b(?:false|true|wrong|correct|incorrect)\b/i.test(text);
}

function cxai_choiceParts(answer) {
    var body = cxai_choiceBody(answer);
    if (!body) return [];
    if (/^\[/.test(body)) {
        try {
            var parsed = JSON.parse(body);
            if (!Array.isArray(parsed) || !parsed.length || parsed.some(function (part) {
                return typeof part !== 'string' && typeof part !== 'number';
            })) return [];
            return parsed.map(function (part) { return String(part).trim(); });
        } catch (_) { return []; }
    }
    var separator = /[|｜¦#]/.test(body) ? /[|｜¦#]/ : /\r?\n/.test(body) ? /\r?\n/ : /[;；]/.test(body) ? /[;；]/ : /[,，、]/;
    return body.split(separator).map(function (part) { return part.trim(); });
}

function cxai_choiceFuzzyIndex(options, answer) {
    if (!cxai_isFuzzyMatchEnabled() || cxai_choiceIsExplanation(answer)) return -1;
    var normalized = cxai_normalizeAnswer(answer);
    // 简短答案、纯英文标识符、数字和公式不做猜测式匹配。
    if (!normalized || normalized.length < 4 || !/[\u3400-\u9fff]/.test(normalized) || /[0-9<>=≤≥≠±×÷+*/%^#._\-]/.test(normalized)) return -1;
    var best = -1, bestScore = 0, nextScore = 0;
    var negative = /不|未|无|非|否|禁止/.test(normalized);
    var suffix = normalized.match(/(方式|方法|技术|协议|机制)$/);
    for (var i = 0; i < options.length; i++) {
        var candidate = cxai_normalizeAnswer(options[i]);
        if (/[0-9<>=≤≥≠±×÷+*/%^#._\-]/.test(candidate) || negative !== /不|未|无|非|否|禁止/.test(candidate)) continue;
        var candidateSuffix = candidate.match(/(方式|方法|技术|协议|机制)$/);
        if (suffix && candidateSuffix && suffix[1] !== candidateSuffix[1]) continue;
        var score = cxai_stringSimilarity(candidate, normalized);
        if (score > bestScore) { nextScore = bestScore; bestScore = score; best = i; }
        else if (score > nextScore) nextScore = score;
    }
    return bestScore >= 0.8 && bestScore - nextScore >= 0.12 ? best : -1;
}

function cxaiExtractLetterIndices(answerStr, optionCount) {
    var text = String(answerStr == null ? '' : answerStr).trim().replace(/[\uFF01-\uFF5E]/g, function (letter) { return String.fromCharCode(letter.charCodeAt(0) - 65248); });
    if (!text) return null;
    var letters;
    if (/^\[/.test(text)) {
        try {
            letters = JSON.parse(text);
            if (!Array.isArray(letters) || !letters.length || letters.some(function (letter) {
                return typeof letter !== 'string' || !/^[A-Za-z]$/.test(letter.trim());
            })) return null;
            letters = letters.map(function (letter) { return letter.trim(); });
        } catch (_) { return null; }
    } else {
        text = text.replace(/^["'“”‘’(（【]+\s*/, '').replace(/\s*["'“”‘’）)】.．:：]+$/, '');
        if (/^[A-Za-z]$/.test(text)) letters = [text];
        else if (/^[A-Z]+$/.test(text)) letters = text.split('');
        else {
            letters = text.split(/[|｜¦,，、;；\s和与及]+/);
            if (letters.length < 2 || letters.some(function (letter) { return !/^[A-Za-z]$/.test(letter); })) return null;
        }
    }
    var count = Number.isInteger(optionCount) && optionCount > 0 ? Math.min(optionCount, 26) : 26;
    var indices = [];
    for (var i = 0; i < letters.length; i++) {
        var idx = letters[i].toUpperCase().charCodeAt(0) - 65;
        if (idx < 0 || idx >= count || indices.indexOf(idx) !== -1) return null;
        indices.push(idx);
    }
    return indices.length ? indices : null;
}



function cxaiExtractImages(htmlStr) {
    if (!htmlStr) return [];
    var imgs = [];
    var re = /<img[^>]+src=["']([^"']+)["'][^>]*/gi;
    var m;
    while ((m = re.exec(htmlStr)) !== null) {
        if (m[1] && m[1].indexOf('data:') === -1) { imgs.push(m[1]); }
    }
    return imgs;
}

function cxaiMatchByLetter(answerStr, optionCount) {
    if (!answerStr || !optionCount) return -1;
    var match = String(answerStr).trim().replace(/[\uFF01-\uFF5E]/g, function (letter) { return String.fromCharCode(letter.charCodeAt(0) - 65248); }).match(/^["'“”‘’(（【\[]*\s*([A-Za-z])\s*[\].、．:：,，;；"'“”‘’）)】]*$/);
    if (!match) return -1;
    var idx = match[1].toUpperCase().charCodeAt(0) - 65;
    return idx >= 0 && idx < optionCount ? idx : -1;
}

function cxaiMatchMultipleByLetter(answerStr, optionCount) {
    if (!answerStr || !optionCount) return [];
    var text = String(answerStr).trim().replace(/[\uFF01-\uFF5E]/g, function (letter) { return String.fromCharCode(letter.charCodeAt(0) - 65248); }), letters;
    if (/^\[/.test(text)) {
        try { letters = JSON.parse(text); } catch (_) { return []; }
        if (!Array.isArray(letters)) return [];
    } else if (/^[A-Z]+$/.test(text)) letters = text.split('');
    else letters = text.split(/[|｜¦,，、;；\s和与及]+/);
    if (letters.length < 2) return [];
    var result = [];
    for (var i = 0; i < letters.length; i++) {
        if (typeof letters[i] !== 'string' || !/^[A-Za-z]$/.test(letters[i].trim())) return [];
        var idx = letters[i].trim().toUpperCase().charCodeAt(0) - 65;
        if (idx < 0 || idx >= optionCount || result.indexOf(idx) !== -1) return [];
        result.push(idx);
    }
    return result;
}

function cxaiFindAnswerIndex(optionsArr, answerStr) {
    if (!Array.isArray(optionsArr) || !optionsArr.length) return -1;
    var rawAnswer = String(answerStr == null ? '' : answerStr).trim(), direct = [];
    for (var d = 0; d < optionsArr.length; d++) {
        if (String(optionsArr[d] == null ? '' : optionsArr[d]).trim() === rawAnswer) direct.push(d);
    }
    if (direct.length) return direct.length === 1 ? direct[0] : -1;
    var answer = cxai_choiceBody(answerStr);
    if (!answer) return -1;
    var options = optionsArr.map(cxai_choiceText), normalized = cxai_choiceText(answer);
    var labeled = answer.match(/^([A-Za-z])\s*[.、．:：)）]\s*(.+)$/);
    if (labeled) {
        var labeledIndex = labeled[1].toUpperCase().charCodeAt(0) - 65;
        return labeledIndex >= 0 && labeledIndex < options.length && cxai_choiceText(labeled[2]) === options[labeledIndex] ? labeledIndex : -1;
    }
    var caseExact = [], caseAnswer = cxai_choiceText(answer, true);
    for (var c = 0; c < optionsArr.length; c++) if (caseAnswer && cxai_choiceText(optionsArr[c], true) === caseAnswer) caseExact.push(c);
    if (caseExact.length) return caseExact.length === 1 ? caseExact[0] : -1;
    var exact = [];
    for (var i = 0; i < options.length; i++) if (normalized && options[i] === normalized) exact.push(i);
    if (exact.length === 1) return exact[0];
    if (exact.length > 1) return -1;
    var letters = cxaiExtractLetterIndices(answer, options.length);
    if (letters) return letters.length === 1 ? letters[0] : -1;
    if (/^\d+$/.test(answer)) {
        var numeric = Number(answer);
        return Number.isInteger(numeric) && numeric >= 0 && numeric < options.length ? numeric : -1;
    }
    if (cxai_choiceIsExplanation(answer)) return -1;
    return cxai_choiceFuzzyIndex(options, normalized);
}


function cxaiFindMultipleIndices(optionsArr, answerStr) {
    if (!Array.isArray(optionsArr) || !optionsArr.length) return [];
    var rawAnswer = String(answerStr == null ? '' : answerStr).trim(), direct = [];
    for (var d = 0; d < optionsArr.length; d++) {
        if (String(optionsArr[d] == null ? '' : optionsArr[d]).trim() === rawAnswer) direct.push(d);
    }
    if (direct.length) return direct.length === 1 ? direct : [];
    var answer = cxai_choiceBody(answerStr);
    if (!answer) return [];
    // 完整选项文本（如 CAD）优先于字母组合；带字母标签时同时核对正文。
    if (/^[A-Za-z]\s*[.、．:：)）]\s*.+$/.test(answer)) {
        var labeledIndex = cxaiFindAnswerIndex(optionsArr, answer);
        return labeledIndex >= 0 ? [labeledIndex] : [];
    }
    var options = optionsArr.map(cxai_choiceText), normalized = cxai_choiceText(answer);
    var caseWhole = [], caseAnswer = cxai_choiceText(answer, true);
    for (var c = 0; c < optionsArr.length; c++) if (caseAnswer && cxai_choiceText(optionsArr[c], true) === caseAnswer) caseWhole.push(c);
    if (caseWhole.length) return caseWhole.length === 1 ? caseWhole : [];
    var whole = [];
    for (var i = 0; i < options.length; i++) if (normalized && options[i] === normalized) whole.push(i);
    if (whole.length) return whole.length === 1 ? whole : [];
    var letters = cxaiExtractLetterIndices(answer, optionsArr.length);
    if (letters) return letters;
    var numericText = answer.replace(/选项|第/g, '').trim();
    if (/^\d+(?:[|｜¦,，、;；\s和与及]+\d+)*$/.test(numericText)) {
        var numbers = numericText.split(/[|｜¦,，、;；\s和与及]+/).map(Number);
        if (numbers.some(function (idx) { return !Number.isInteger(idx) || idx < 0 || idx >= options.length; })) return [];
        return Array.from(new Set(numbers));
    }
    var parts = cxai_choiceParts(answer);
    if (!parts.length || parts.some(function (part) { return !part; })) return [];
    var matched = [];
    for (var p = 0; p < parts.length; p++) {
        var idx = cxaiFindAnswerIndex(optionsArr, parts[p]);
        if (idx < 0 || matched.indexOf(idx) !== -1) return [];
        matched.push(idx);
    }
    return matched;
}


// ── 题目文本清洗工具 ──
// 注意：这两个函数原先定义在 cxai_startDoQuizTimu 函数体内，导致
// cxai_doHomeWork / cxai_missonExam / cxai_doExamPreview / cxai_doWork
// 调用时抛 ReferenceError（严格模式下嵌套函数声明对外不可见），
// 作业、考试、整卷预览、手机版测验的答题流程因此全部失效。已上移到顶层作用域。
function cxai_tidyStr(s) {
    if (s) {
        let str = s.replace(/<(?!img).*?>/g, "").replace(/^【.*?】\s*/, '').replace(/\s*（\d+\.\d+分）$/, '').trim().replace(/&nbsp;/g, '').replace(new RegExp("&nbsp;", ("gm")), '').replace(/^\s+/, '').replace(/\s+$/, '');
        return str
    } else {
        return null
    }
}

function cxai_tidyQuestion(s) {
    if (s) {
        let str = s.replace(/<(?!img).*?>/g, "").replace(/^【.*?】\s*/, '').replace(/\s*（\d+\.\d+分）$/, '').replace(/^\d+[.、]/, '').trim().replace(/&nbsp;/g, '').replace('javascript:void(0);', '').replace(new RegExp("&nbsp;", ("gm")), '').replace(/^\s+/, '').replace(/\s+$/, '');
        return str
    } else {
        return null;
    }
}


function cxai_stringSimilarity(s1, s2) {
    if (!s1 && !s2) return 1;
    if (!s1 || !s2) return 0;
    // 统一小写、去除首尾空白
    s1 = s1.toLowerCase().trim();
    s2 = s2.toLowerCase().trim();
    if (s1 === s2) return 1;
    var len1 = s1.length, len2 = s2.length;
    if (len1 === 0 || len2 === 0) return 0;
    // Levenshtein距离 - 空间优化版
    var prev = [], curr = [];
    for (var j = 0; j <= len2; j++) prev[j] = j;
    for (var i = 1; i <= len1; i++) {
        curr[0] = i;
        for (var j = 1; j <= len2; j++) {
            if (s1[i - 1] === s2[j - 1]) {
                curr[j] = prev[j - 1];
            } else {
                curr[j] = 1 + Math.min(prev[j], curr[j - 1], prev[j - 1]);
            }
        }
        var tmp = prev; prev = curr; curr = tmp;
    }
    var maxLen = Math.max(len1, len2);
    return 1 - prev[len2] / maxLen;
}


// 全角→半角标点统一（仅映射常见标点，避免误伤中文内容）
function cxai_normalizePunct(s) {
    if (!s) return s;
    var map = {'，':',', '。':'.', '；':';', '：':':', '！':'!', '？':'?', '、':',', '\u3000':' '};
    var r = s;
    for (var k in map) { if (!map.hasOwnProperty(k)) continue; r = r.split(k).join(map[k]); }
    return r;
}

// 答案文本归一化：全角→半角（用于文本匹配；不做后缀剥离，避免"存储技术"≠"存储方式"被强行视为相等）
function cxai_normalizeAnswer(s) {
    if (!s) return '';
    var r = cxai_normalizePunct(String(s));
    return r.toLowerCase().replace(/[\s　]+/g, '').trim();
}

// 相似度匹配专用归一化：在文本归一化基础上剥掉常见技术后缀（方式/方法/技术/协议/机制），
// 只用于模糊匹配放宽容差，绝不用于精确相等判断
function cxai_normalizeAnswerLoose(s) {
    var r = cxai_normalizeAnswer(s);
    if (!r) return r;
    var _sufs = ['方式', '方法', '技术', '协议', '机制'];
    for (var i = 0; i < _sufs.length; i++) {
        var _suf = _sufs[i];
        if (r.length > _suf.length && r.indexOf(_suf, r.length - _suf.length) !== -1) {
            r = r.substring(0, r.length - _suf.length);
            break;
        }
    }
    return r;
}

// 填空题多空答案拆分：题库（N1/icodef/大学搜题酱）常用 "#" 分隔多空，AI 按 answer_format 用 "|"，
// 题库也会返回整段带换行的文本。统一在此拆分：
//  - 单空题（blankCount<=1）不拆，含 "#" 的答案原样返回（如 "C#语言"）
//  - 多空题按 | / # / 换行 拆分，并去掉 "(1) "、"1、"、"第1空：" 这类序号前缀
function cxaiSplitFillAnswers(answer, blankCount) {
    var value = answer;
    if (typeof value === 'string') {
        var s = value.trim();
        if (!s) return [];
        var jsonText = s.replace(/^```(?:json)?\s*\r?\n/i, '').replace(/\r?\n```\s*$/, '');
        if (/^\[[\s\S]*\]$/.test(jsonText)) {
            try {
                var parsed = JSON.parse(jsonText);
                if (Array.isArray(parsed)) value = parsed;
            } catch (_) {}
        }
    }
    if (Array.isArray(value)) {
        if (!value.every(function (part) { return typeof part === 'string' || typeof part === 'number'; })) return [];
        return value.map(function (part) { return String(part).trim(); });
    }
    var text = String(value == null ? '' : value).trim();
    if (!text) return [];
    if (!(blankCount > 1)) return [text];
    var parts;
    if (text.indexOf('|') !== -1) parts = text.split('|');
    else if (text.indexOf('¦') !== -1) parts = text.split('¦');
    else if (text.indexOf('#') !== -1) parts = text.split('#');
    else if (/\n/.test(text)) parts = text.split(/\r?\n/);
    else parts = [text];
    return parts.map(function (part) {
        return part.replace(/^\s*(?:[（(]\s*(?:\d+|[一二三四五六七八九十]+)\s*[)）]\s*|第\s*\d+\s*空\s*[:：]\s*|\d+\s*(?:[、:：]\s*|[.．](?!\d)\s*))/, '').trim();
    });
}

var _cxaiAutoSubmitBlocked = false;
var _cxaiWriteVerificationFailed = false;
var _cxaiChapterReviewPending = false;
function cxai_markQuestionFailed(message, cause, meta) {
    _cxaiAutoSubmitBlocked = true;
    if (cause && cause._writeVerificationFailed) _cxaiWriteVerificationFailed = true;
    if (cause && cause._needsReview) _cxaiChapterReviewPending = true;
    if (typeof _cxaiQuizSkipped === 'number') _cxaiQuizSkipped++;
    if (typeof _cxaiDesktopSkipped === 'number') _cxaiDesktopSkipped++;
    if (message && typeof cxai_logger === 'function') cxai_logger(message, 'red');
    cxai_answerStage('failed', message || '待人工核对', meta);
}

function cxai_answerStage(stage, detail, meta) {
    if (typeof cxai_setQuestionStage === 'function') cxai_setQuestionStage(stage, detail, meta);
}

function cxai_captureQuestionContext(node) {
    var meta = typeof cxai_currentQuestionMeta !== 'undefined' ? cxai_currentQuestionMeta : null;
    var href = typeof location !== 'undefined' ? String(location.href) : null;
    var doc = node && node.ownerDocument;
    function docUrl() {
        try { return doc && doc.location ? String(doc.location.href) : null; } catch (_) { return null; }
    }
    var originalDocUrl = docUrl();
    return {
        meta: meta,
        current: function () {
            if (node && node.isConnected === false) return false;
            if (href !== null && String(location.href) !== href || originalDocUrl !== null && docUrl() !== originalDocUrl) return false;
            return meta == null || typeof cxai_currentQuestionMeta === 'undefined' || cxai_currentQuestionMeta === meta;
        },
        check: function () {
            if (!this.current()) {
                var stale = new Error('题目页面已切换，未继续写入旧题');
                stale._cancelled = true;
                throw stale;
            }
            if (typeof cxai_isPaused === 'function' && cxai_isPaused()) {
                var paused = new Error('任务已暂停');
                paused._paused = true;
                throw paused;
            }
        }
    };
}

function cxai_unverifiedAnswerWrite(error) {
    if (error && error._cancelled && !error._paused) return error;
    var failure = new Error(error && error.message || '写入后的答案状态未能确认');
    failure._writeVerificationFailed = true;
    return failure;
}

function cxai_optionElementSelected(node) {
    if (!node) return false;
    var input = node.matches && node.matches('input[type="radio"], input[type="checkbox"]') ? node :
        node.querySelector && node.querySelector('input[type="radio"], input[type="checkbox"]');
    if (input && typeof input.checked === 'boolean') return input.checked;
    if (node.getAttribute) {
        var aria = node.getAttribute('aria-checked');
        if (aria === null) aria = node.getAttribute('aria-selected');
        if (aria === 'true' || aria === 'false') return aria === 'true';
    }
    var selectedClass = /(?:^|\s)(?:cur|active|checked|selected|check_answer(?:_dx)?)(?=\s|$)/;
    if (selectedClass.test(String(node.className || ''))) return true;
    if (node.querySelector && node.querySelector('.check_answer, .check_answer_dx, [aria-checked="true"]')) return true;
    var label = node.getAttribute && node.getAttribute('aria-label');
    return /(?:^|[，。；,;：:\s])(?:已选中|已选择|已选|已勾选|selected)$/i.test(String(label || '').trim());
}

function cxai_optionControls(direct) {
    if (direct) {
        return {
            selected: cxai_optionElementSelected,
            click: function (node) { node.click(); }
        };
    }
    return { selected: cxai_subOptionSelected, click: function (node) { $(node).parent().click(); } };
}

function cxai_selectedOptionCount($options, direct) {
    if (!$options || !$options.length) return 0;
    return $options.toArray().filter(cxai_optionControls(direct).selected).length;
}

async function cxai_reviewChoiceAnswer($options, options) {
    if (!$options || !$options.length) throw new Error('未找到本题选项');
    var context = options.context;
    var multiple = options.type === 1;
    var selectedCount = cxai_selectedOptionCount($options, options.direct);
    var redo = cxai_isRedoMode();
    if (!redo && (selectedCount === 1 || multiple && selectedCount > 0)) return { alreadyAnswered: true };
    if (!redo && !multiple && selectedCount > 1) throw new Error('单选控件出现多个选中项，已保留现有答案');
    var texts = options.texts || $options.toArray().map(function (node) {
        var text = cxai_tidyStr($(node).html()) || $(node).text();
        return String(text || '').trim();
    });
    if (texts.length !== $options.length || texts.some(function (text) { return !text; })) throw new Error('题目选项尚未加载完整');
    var promptType = options.type === 3 ? '判断题' : multiple ? '多选题' : '单选题';
    var prompt = cxai_buildPrompt({
        type: promptType, question: options.question, options: texts,
        answer_format: options.type === 3 ? '只回答正确或错误' : multiple ? "用'|'分隔多个答案" : '只回答一个选项字母或选项内容'
    });
    context.check();
    var answer = await cxai_getAnswer(options.type, prompt);
    context.check();
    if (localStorage.getItem('cxaiSetting.goodStudent') === 'true') {
        cxai_logger('答案（仅展示，等待手动填写）：' + String(answer), 'blue');
        return { manual: true };
    }
    // The user may answer while the model is working. Never replace that selection outside redo.
    var afterAnswer = cxai_selectedOptionCount($options, options.direct);
    if (!redo && afterAnswer) {
        if (multiple || afterAnswer === 1) return { alreadyAnswered: true };
        throw new Error('作答期间出现多个选中项，已保留现有答案');
    }
    var indexes;
    if (options.type === 3) {
        var judge = cxai_parseJudgeAnswer(answer);
        var index = judge === null ? -1 : cxai_findJudgeOptionIndex(texts, judge === 'true');
        indexes = index >= 0 ? [index] : [];
    } else {
        indexes = cxai_matchOptionIndexes(texts, answer, multiple);
    }
    var controls = cxai_optionControls(options.direct);
    controls.context = context;
    await cxai_applyChoiceIndexes($options, indexes, multiple, controls);
    if (options.title && options.title[0] && localStorage.getItem('cxaiSetting.alterTitle') === 'true') {
        var note = options.title[0].ownerDocument.createElement('p');
        note.style.color = 'green';
        note.textContent = '📖 ' + cxaiGetDisplayAnswer(answer, texts);
        options.title.append(note);
    }
    return { verified: true, instant: answer && answer._instant };
}

function cxai_runChoiceQuestion($options, options) {
    var context = cxai_captureQuestionContext(options.node);
    options.context = context;
    function next(delay) {
        setTimeout(function () { if (context.current() && typeof options.next === 'function') options.next(); }, delay);
    }
    return cxai_reviewChoiceAnswer($options, options).then(function (result) {
        if (!context.current()) return;
        if (result.manual) {
            cxai_markQuestionFailed('此题仅展示答案，等待手动核对', null, context.meta);
            if (!options.stopOnFailure) next(cxaiCfg.time);
            return;
        }
        if (result.alreadyAnswered) cxai_answerStage('skipped', '保留已有作答', context.meta);
        cxai_logger(result.alreadyAnswered ? '此题已有作答，未覆盖' : '选项写入已核对，准备下一题', 'green');
        next(result.alreadyAnswered || result.instant ? 30 : cxaiCfg.time);
    }).catch(function (error) {
        if (!context.current()) return;
        var continueForReview = options.continueOnReview && error && error._needsReview && !error._writeVerificationFailed;
        if (error && error._cancelled && !error._paused && !continueForReview) return;
        if (error && error._paused) {
            if (typeof options.retry === 'function') setTimeout(function () { if (context.current()) options.retry(); }, 5000);
            return;
        }
        cxai_markQuestionFailed(error && error.message || '选项未完成，请手动核对', error, context.meta);
        if ((!options.stopOnFailure || continueForReview) && !(error && error._writeVerificationFailed)) next(cxaiCfg.time);
    });
}

function cxai_answerPlainText(value) {
    var text = String(value == null ? '' : value);
    if (/<\/?(?:p|div|span|br|strong|b|i|u|em|font)(?:\s|>|\/)/i.test(text)) {
        text = text.replace(/<br\s*\/?\s*>/gi, '\n').replace(/<[^>]*>/g, '');
        text = text.replace(/&nbsp;|&#160;/gi, ' ').replace(/&lt;/gi, '<').replace(/&gt;/gi, '>').replace(/&quot;/gi, '"').replace(/&#39;|&apos;/gi, "'").replace(/&amp;/gi, '&');
    }
    return text.replace(/\u200b/g, '').trim();
}

function cxai_getFillEditor(node) {
    if (!node) return null;
    if (node.tagName && node.tagName !== 'TEXTAREA') return null;
    var id = node.id || node.name;
    if (!id) return null;
    var win = node.ownerDocument && node.ownerDocument.defaultView;
    var ue = null;
    try { ue = win && win.UE; } catch (_) {}
    if (!ue && typeof UE !== 'undefined') ue = UE;
    if (!ue) return null;
    try {
        if (ue.instants) {
            var keys = Object.keys(ue.instants);
            for (var i = 0; i < keys.length; i++) {
                var candidate = ue.instants[keys[i]];
                if (candidate && (candidate.key === id || candidate.id === id || candidate.container && candidate.container.id === id)) return candidate;
            }
        }
        var looksLikeEditor = /^(?:answerEditor|ananas-editor|ueditor)/i.test(id);
        try { looksLikeEditor = looksLikeEditor || Boolean(node.closest && node.closest('.subEditor, .divText, [data-editorindex], .XztiHover1')); } catch (_) {}
        if (looksLikeEditor && typeof ue.getEditor === 'function') return ue.getEditor(id);
    } catch (_) {}
    return null;
}

function cxai_readFillValue(node) {
    var editor = cxai_getFillEditor(node);
    try {
        if (editor && typeof editor.getContentTxt === 'function') return editor.getContentTxt();
        if (editor && typeof editor.getContent === 'function') return editor.getContent();
    } catch (_) {}
    return node && (node.value != null ? node.value : node.textContent) || '';
}

function cxai_setFillNativeValue(node, value) {
    if (!node) throw new Error('未找到填空输入区域');
    var win = node.ownerDocument && node.ownerDocument.defaultView;
    var descriptor = null;
    try {
        var prototype = node.tagName === 'TEXTAREA' ? win.HTMLTextAreaElement.prototype : win.HTMLInputElement.prototype;
        descriptor = Object.getOwnPropertyDescriptor(prototype, 'value');
    } catch (_) {}
    if (descriptor && descriptor.set) descriptor.set.call(node, value);
    else node.value = value;
    if (typeof node.dispatchEvent === 'function') {
        var EventClass = win && win.Event || (typeof Event !== 'undefined' && Event);
        if (EventClass) ['input', 'change', 'blur'].forEach(function (name) { node.dispatchEvent(new EventClass(name, { bubbles: true })); });
    }
}

function cxai_setFillEditorValue(editor, value) {
    return new Promise(function (resolve, reject) {
        var finished = false;
        var timer = setTimeout(function () { if (!finished) { finished = true; reject(new Error('填空编辑器未准备好')); } }, 5000);
        function write() {
            if (finished) return;
            finished = true;
            clearTimeout(timer);
            try {
                if (typeof cxai_isPaused === 'function' && cxai_isPaused()) {
                    var pauseError = new Error('任务已暂停');
                    pauseError._paused = true;
                    throw pauseError;
                }
                var html = String(value).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/\r?\n/g, '<br>');
                editor.setContent(html);
                resolve();
            } catch (error) { reject(error); }
        }
        if (editor.isReady === false && typeof editor.ready === 'function') editor.ready(write);
        else write();
    });
}

function cxai_makeFillTargets(fields) {
    return Array.prototype.slice.call(fields || []).map(function (node) {
        if (node && typeof node.read === 'function' && typeof node.write === 'function') return node;
        return {
            read: function () { return cxai_readFillValue(node); },
            write: async function (value) {
                var editor = cxai_getFillEditor(node);
                if (editor && typeof editor.setContent === 'function') await cxai_setFillEditorValue(editor, value);
                cxai_setFillNativeValue(node, value);
            }
        };
    });
}

function cxai_fillFieldsComplete(fields) {
    var targets = cxai_makeFillTargets(fields);
    return targets.length > 0 && targets.every(function (target) {
        try {
            var text = cxai_answerPlainText(target.read());
            return Boolean(text) && !/^(?:暂无答案|无答案|不确定|不知道|null|undefined)$/i.test(text);
        } catch (_) { return false; }
    });
}

function cxai_requireFillAnswers(answer, count) {
    var parts = cxaiSplitFillAnswers(answer, count);
    if (!(count > 0) || parts.length !== count || parts.some(function (part) { return typeof part !== 'string' || !part.trim() || /^(?:暂无答案|无答案|不确定|不知道|null|undefined)$/i.test(part.trim()); })) {
        throw new Error('答案数量与填空数量不一致，已保留原答案，请手动核对');
    }
    return parts;
}

async function cxai_writeFillAnswers(answer, fields, preserveWhitespace) {
    var targets = cxai_makeFillTargets(fields);
    var parts = cxai_requireFillAnswers(answer, targets.length);
    if (preserveWhitespace) {
        var originalParts = Array.isArray(answer) ? answer : null;
        if (!originalParts && typeof answer === 'string') {
            try {
                var jsonText = answer.trim().replace(/^```(?:json)?\s*\r?\n/i, '').replace(/\r?\n```\s*$/, '');
                var parsed = JSON.parse(jsonText);
                if (Array.isArray(parsed)) originalParts = parsed;
            } catch (_) {}
        }
        if (originalParts && originalParts.length === parts.length) parts = originalParts.map(function (part) { return String(part); });
    }
    var meta = typeof cxai_currentQuestionMeta !== 'undefined' ? cxai_currentQuestionMeta : null;
    var context = cxai_captureQuestionContext(meta && (meta.questionRoot || meta.rootNode) || fields && fields[0]);
    var preserveExisting = !cxai_isRedoMode();
    var expected = [];
    var attempted = false;
    function normalize(value) {
        var plain = String(value == null ? '' : value).replace(/\r\n?/g, '\n');
        return preserveWhitespace ? plain : cxai_answerPlainText(plain).replace(/\s+/g, ' ');
    }
    try {
        context.check();
        for (var i = 0; i < targets.length; i++) {
            context.check();
            var before = targets[i].read();
            var prior = cxai_answerPlainText(before);
            if (preserveExisting && prior && !/^(?:暂无答案|无答案|不确定|不知道|null|undefined)$/i.test(prior)) {
                expected[i] = normalize(before);
                continue;
            }
            expected[i] = normalize(parts[i]);
            attempted = true;
            await targets[i].write(parts[i]);
            context.check();
            if (normalize(targets[i].read()) !== expected[i]) throw new Error('第' + (i + 1) + '空写入后未能确认，已停止自动提交');
        }
        if (!cxai_fillFieldsComplete(targets) || targets.some(function (target, index) { return normalize(target.read()) !== expected[index]; })) {
            throw new Error('答题控件回读不一致，已停止自动提交');
        }
    } catch (error) {
        if (attempted) throw cxai_unverifiedAnswerWrite(error);
        throw error;
    }
    cxai_answerStage(attempted ? 'verified' : 'skipped', attempted ? '文本控件已核对' : '保留已有作答', context.meta);
    return parts;
}

async function cxai_applyChoiceIndexes($options, indexes, isMultiple, controls) {
    if (!$options || !Array.isArray(indexes) || !indexes.length || new Set(indexes).size !== indexes.length || indexes.some(function (index) { return !Number.isInteger(index) || index < 0 || index >= $options.length; }) || !isMultiple && indexes.length !== 1) throw new Error('选项答案不完整');
    var nodes = $options.toArray();
    controls = controls || cxai_optionControls(false);
    var context = controls.context || cxai_captureQuestionContext(nodes[0]);
    var check = function () {
        context.check();
        if (nodes.some(function (node) { return !node || node.isConnected === false; })) {
            var error = new Error('选项控件已变更，未继续操作');
            error._cancelled = true;
            throw error;
        }
    };
    var attempted = false;
    var target = new Set(indexes);
    async function click(index) {
        check();
        attempted = true;
        controls.click(nodes[index], index);
        await new Promise(function (resolve) { setTimeout(resolve, 150); });
    }
    function sameSelection() {
        return nodes.every(function (node, index) { return Boolean(controls.selected(node, index)) === target.has(index); });
    }
    try {
        check();
        if (isMultiple) {
            for (var i = 0; i < nodes.length; i++) {
                if (!target.has(i) && controls.selected(nodes[i], i)) await click(i);
            }
        }
        for (var j = 0; j < indexes.length; j++) {
            if (!controls.selected(nodes[indexes[j]], indexes[j])) await click(indexes[j]);
        }
        var deadline = Date.now() + 1800;
        for (;;) {
            check();
            if (sameSelection()) break;
            if (Date.now() >= deadline) throw new Error('点击后的完整选项状态未能确认');
            await new Promise(function (resolve) { setTimeout(resolve, 100); });
        }
    } catch (error) {
        if (attempted || !(error && (error._paused || error._cancelled))) throw cxai_unverifiedAnswerWrite(error);
        throw error;
    }
    if (!controls.silentStage) cxai_answerStage('verified', '已核对完整选项集合', context.meta);
}

function cxai_makeQuizFillTargets($container, contextWindow) {
    return $container.find('[data-editorindex]').toArray().map(function (block) {
        var index = $(block).attr('data-editorindex');
        var itemId = $(block).attr('data-itemid');
        var textarea = $(block).find('textarea').first()[0];
        if (!textarea && itemId) textarea = $container.find('textarea').filter(function () { return this.id === 'answer' + itemId || this.name === 'answer' + itemId; })[0];
        function editor() {
            try {
                if (contextWindow.editors && contextWindow.editors[index]) return contextWindow.editors[index].ueditor;
                if (contextWindow.UE && contextWindow.UE.instants && contextWindow.UE.instants['ueditorInstant' + index]) return contextWindow.UE.instants['ueditorInstant' + index];
            } catch (_) {}
            return cxai_getFillEditor(textarea);
        }
        return {
            read: function () {
                var instance = editor();
                try {
                    if (instance && typeof instance.getContentTxt === 'function') return instance.getContentTxt();
                    if (instance && typeof instance.getContent === 'function') return instance.getContent();
                } catch (_) {}
                return textarea && textarea.value || '';
            },
            write: async function (value) {
                var instance = editor();
                if (!instance && !textarea) throw new Error('未找到填空编辑器实例');
                if (instance) await cxai_setFillEditorValue(instance, value);
                if (textarea) cxai_setFillNativeValue(textarea, value);
            }
        };
    });
}

function cxai_makeDesktopFillTargets($wrappers) {
    return $wrappers.toArray().map(function (wrapper) {
        var textarea = $(wrapper).find('textarea').first()[0];
        var iframe = $(wrapper).find('iframe').first()[0];
        function editable() {
            try {
                var doc = iframe && (iframe.contentDocument || iframe.contentWindow.document);
                return doc && (doc.querySelector('.view') || doc.body);
            } catch (_) { return null; }
        }
        return {
            read: function () {
                var body = editable();
                return body && cxai_answerPlainText(body.textContent) ? body.textContent : textarea && cxai_readFillValue(textarea) || '';
            },
            write: async function (value) {
                var instance = cxai_getFillEditor(textarea);
                var body = editable();
                if (instance) await cxai_setFillEditorValue(instance, value);
                else if (body) {
                    body.textContent = value;
                    var win = body.ownerDocument.defaultView;
                    if (win && win.Event) ['input', 'change'].forEach(function (name) { body.dispatchEvent(new win.Event(name, { bubbles: true })); });
                }
                if (textarea) cxai_setFillNativeValue(textarea, value);
                if (!instance && !body && !textarea) throw new Error('未找到可写入的填空编辑器');
            }
        };
    });
}

function cxai_findBestFuzzyMatch(optionTexts, aiAnswer, threshold, silent) {
    if (!cxai_isFuzzyMatchEnabled()) return -1;
    if (!aiAnswer || !optionTexts || optionTexts.length === 0) return -1;
    threshold = (threshold !== undefined) ? threshold : 0.5;
    var ansNorm = cxai_normalizeAnswerLoose(aiAnswer);
    var bestIndex = -1, bestScore = 0;
    for (var i = 0; i < optionTexts.length; i++) {
        var optNorm = cxai_normalizeAnswerLoose(optionTexts[i].replace(/^[A-Z]\s*/, ''));
        var score = cxai_stringSimilarity(optNorm, ansNorm);
        if (score > bestScore) {
            bestScore = score;
            bestIndex = i;
        }
    }
    if (bestScore >= threshold) {
        if (!silent) cxai_logger('相似度匹配: 最佳匹配项[' + bestIndex + '] 相似度=' + (bestScore * 100).toFixed(1) + '%', 'blue');
        return bestIndex;
    }
    if (!silent) console.log('[AI智脑Pro] 相似度匹配: 所有选项相似度均低于阈值(' + (threshold * 100) + '%)，最高=' + (bestScore * 100).toFixed(1) + '%');
    return -1;
}


function cxai_findFuzzyMatchMultiple(optionTexts, aiAnswer, threshold) {
    if (!cxai_isFuzzyMatchEnabled()) return [];
    if (!aiAnswer || !optionTexts || optionTexts.length === 0) return [];
    threshold = (threshold !== undefined) ? threshold : 0.5;
    var parts = aiAnswer.split(/[\|｜\n;；,，、]+/).map(function(s) { return s.trim(); }).filter(function(s) { return s.length > 0; });
    var matched = [];
    for (var p = 0; p < parts.length; p++) {
        var part = parts[p].trim();
        if (!part) continue;
        var partNorm = cxai_normalizeAnswerLoose(part);
        var bestIndex = -1, bestScore = 0;
        for (var i = 0; i < optionTexts.length; i++) {
            var optNorm = cxai_normalizeAnswerLoose(optionTexts[i].replace(/^[A-Z]\s*/, ''));
            var score = cxai_stringSimilarity(optNorm, partNorm);
            if (score > bestScore) {
                bestScore = score;
                bestIndex = i;
            }
        }
        if (bestScore >= threshold && matched.indexOf(bestIndex) === -1) {
            matched.push(bestIndex);
            cxai_logger('相似度匹配(多选): "' + part + '" → 选项[' + bestIndex + '] 相似度=' + (bestScore * 100).toFixed(1) + '%', 'blue');
        }
    }
    return matched;
}


function cxai_getRate() {
    var stored = localStorage.getItem('cxaiSetting.rate');
    var n = stored !== null ? parseFloat(stored) : (cxaiCfg.rate || 1);
    if (!isFinite(n) || n <= 0) n = 1;
    if (n > 16) n = 16;
    return n;
}

// 将当前倍速实时应用到所有正在播放的 video/audio（不等待下一任务）
function cxai_applyRateToCurrentMedia() {
    try {
        var rate = cxai_getRate();
        // 搜索顶层及所有 iframe 中的媒体元素
        var docs = [];
        try { if (top && top.document) docs.push(top.document); } catch (_) { /* top 不可用 */ }
        try {
            var frames = top.frames;
            for (var i = 0; i < frames.length; i++) {
                try { docs.push(frames[i].document); } catch (_) { console.warn("[AI智脑Pro] 异常:", _.message); }
            }
        } catch (_) { console.warn("[AI智脑Pro] 异常:", _.message); }
        docs.push(document); // 降级：当前文档
        var found = 0;
        docs.forEach(function (doc) {
            if (!doc) return;
            ['video', 'audio'].forEach(function (tag) {
                var media = doc.querySelector(tag);
                if (media && !media.paused) {
                    media.playbackRate = rate;
                    found++;
                }
            });
        });
        if (found > 0) {
            cxai_logger('倍速已实时应用至当前播放媒体（' + rate + '×）', 'green');
        }
    } catch (_) { console.warn("[AI智脑Pro] 异常:", _.message); }
}

function cxai_parseJudgeAnswer(agrs) {
    if (agrs === undefined || agrs === null) return null;
    var raw = String(agrs).trim().replace(/[\uFF01-\uFF5E]/g, function (letter) { return String.fromCharCode(letter.charCodeAt(0) - 65248); });
    if (!raw) return null;
    var conclusion = raw.match(/(?:最终答案|正确答案|答案|结论|answer)\s*(?:是|为|[:：])+\s*([^\r\n]+)\s*$/i);
    if (conclusion && conclusion[1].trim() !== raw) return cxai_parseJudgeAnswer(conclusion[1]);
    var compact = raw.replace(/[。，.,!！\s"'“”‘’（）()]/g, '').toLowerCase();
    var trueWords = ['正确', '是', '对', '√', '✓', '✔', 't', 'true', 'ri', 'right', 'yes', 'a'];
    var falseWords = ['错误', '否', '错', '×', '✗', '✘', 'f', 'false', 'wr', 'wrong', 'no', 'b'];
    if (trueWords.indexOf(compact) !== -1) return 'true';
    if (falseWords.indexOf(compact) !== -1) return 'false';
    if (/不(?:一定|总是)(?:正确|错误|不正确)|未必(?:正确|错误)|不能确定|无法确定|不确定|(?:可能|也许|或许|大概)(?:是)?(?:正确|错误|对|错)|\b(?:possibly|probably|maybe)\s+(?:true|false|right|wrong|correct|incorrect)\b|\bnot\s+necessarily\s+(?:true|false|right|wrong|correct|incorrect)\b|\bnot\s+(?:entirely|completely|wholly|fully)\s+(?:false|wrong|incorrect)\b/i.test(raw)) return null;
    if (/不完全(?:错误|不正确)/.test(compact)) return null;
    var marked = raw.toLowerCase()
        .replace(/(?:并非|并不是|不是|绝非|绝不是)(?:没有|并无|毫无|无)(?:任何)?(?:不正确|不对|错误|错)|(?:并非|并不是|不是|绝非|绝不是)无误|\bnot\s+(?:without|free\s+of)\s+(?:any\s+)?(?:errors?|mistakes?)\b/g, ' __CXAI_FALSE__ ')
        .replace(/(?:没有|并无|毫无|绝无)(?:任何|丝毫)?(?:不正确|不对)(?:的地方)?|(?:并非|并不是|不是|绝非|绝不是)(?:错误|不正确|不对)|(?:没有|并无|毫无|绝无)(?:任何|丝毫)?(?:错误|错)|没错|不错|无误|\b(?:no|without)\s+(?:any\s+)?(?:errors?|mistakes?)\b/g, ' __CXAI_TRUE__ ')
        .replace(/\b((?:not\s+)+)(false|wrong|incorrect|true|correct|right)\b/g, function (_, negations, word) { var positive = /^(?:true|correct|right)$/.test(word); return ((negations.match(/not/g) || []).length % 2 ? !positive : positive) ? ' __CXAI_TRUE__ ' : ' __CXAI_FALSE__ '; })
        .replace(/并非正确|并不是正确|绝非正确|绝不是正确|不(?:完全|全都)?正确|不是(?:正确|对|事实)|不对|错误|有误|不成立|不符合|否|×|✗|✘|\bnot\s+(?:entirely|completely|wholly|fully|always)\s+(?:true|correct|right)\b|\b(?:false|wrong|incorrect|no)\b/g, ' __CXAI_FALSE__ ')
        .replace(/正确|是对的|说法对|无误|√|✓|✔|\b(?:true|right|correct|yes)\b/g, ' __CXAI_TRUE__ ');
    var positive = marked.indexOf('__CXAI_TRUE__') !== -1;
    var negative = marked.indexOf('__CXAI_FALSE__') !== -1;
    // 未消解的嵌套否定保持未知，不能只取其中的“正确/错误”作反向判断。
    if (/(?:不|并非|并不是|不是|绝非|绝不是|没有|并无|毫无|绝无|\bnot\b)/i.test(marked)) return null;
    return positive === negative ? null : positive ? 'true' : 'false';
}


function cxai_findJudgeOptionIndex(optionTexts, isTrue) {
    var expected = isTrue ? 'true' : 'false', found = -1;
    for (var i = 0; i < optionTexts.length; i++) {
        var text = String(optionTexts[i] == null ? '' : optionTexts[i]).replace(/^\s*[A-Z]\s*[.、．:：)）]\s*/i, '').trim();
        if (cxai_parseJudgeAnswer(text) === expected) {
            if (found !== -1) return -1;
            found = i;
        }
    }
    return found;
}


function cxai_findAnswerTextareas($container) {
    if (!$container || $container.length === 0) return $();
    // 1) 标准 UEditor 下层 textarea，name="answerEditor{questionId}{i}"
    var $eles = $container.find('textarea[name^="answerEditor"]');
    if ($eles.length > 0) return $eles;
    // 2) 旧版/兼容路径
    $eles = $container.find('.subEditor textarea, .Answer .divText textarea, .stem_answer textarea, .edui-editor textarea');
    if ($eles.length > 0) return $eles;
    // 3) 兜底：容器内任意 textarea
    return $container.find('textarea');
}




async function cxai_answerTextControls(fields, type, promptOptions, $title) {
    var targets = cxai_makeFillTargets(fields);
    if (!targets.length) throw new Error('未找到可写入的文本答案区域，请手动核对');
    if (!cxai_isRedoMode() && cxai_fillFieldsComplete(targets)) return { alreadyAnswered: true };
    var opts = Object.assign({}, promptOptions || {});
    opts.preserveWhitespace = true;
    if (targets.length > 1) opts.answer_format = '按输入区域顺序返回恰好' + targets.length + '项的JSON字符串数组，完整回答每个区域；保留所有换行和缩进，不得省略或复制答案凑数';
    var context = cxai_captureQuestionContext($title && $title[0] || fields && fields[0]);
    var answer = await cxai_getAnswer(type, cxai_buildPrompt(opts));
    context.check();
    if (localStorage.getItem('cxaiSetting.goodStudent') === 'true') {
        cxai_markQuestionFailed();
        cxai_logger('文本题答案（仅展示，等待手动填写）：\n' + String(answer), 'blue');
        return { manual: true, answer: answer };
    }
    await cxai_writeFillAnswers(targets.length === 1 ? [String(answer == null ? '' : answer)] : answer, targets, true);
    if ($title && $title.length && localStorage.getItem('cxaiSetting.alterTitle') === 'true') {
        var doc = $title[0].ownerDocument;
        var note = doc.createElement('p');
        note.style.color = 'green';
        note.textContent = '📖 ' + String(answer);
        $title.append(note);
    }
    return { answered: true, answer: answer };
}

function cxai_isRedoMode() {
    var stored = localStorage.getItem('cxaiSetting.redo');
    if (stored !== null) return stored === 'true';
    return !!cxaiCfg.redo;
}


function cxai_isFuzzyMatchEnabled() {
    var stored = localStorage.getItem('cxaiSetting.fuzzyMatch');
    if (stored !== null) return stored === 'true';
    return !!cxaiCfg.fuzzyMatch;
}


// ═══════════════════════════════════════════════════════════════════════════════
//  § 5. UI 浮窗 & 日志
//  cxai_showBox 浮窗渲染/拖拽/设置面板，cxai_logger 日志输出
// ═══════════════════════════════════════════════════════════════════════════════

// 自制弹窗（全 px 内联样式，不依赖 Swal/@require CSS 注入，不受学习通页面 rem/em 缩放影响）
// 用法：cxaiAlert({ title, text, icon: 'success'|'error'|'warning'|'info', confirmText, confirmColor })
// 返回 Promise，resolve(true) 表示点击了确认按钮（兼容 Swal.fire(...).then(res => res.isConfirmed) 用法）
function cxaiAlert(opts) {
    opts = opts || {};
    var doc;
    try { doc = top.document; } catch (_) { doc = document; }
    var win = doc.defaultView || window;
    return new Promise(function (resolve) {
        try {
            // 已有弹窗则先移除，防重复
            var _old = doc.getElementById('cxai-alert-overlay');
            if (_old) {
                _old.dispatchEvent(new win.Event('cxai-alert-replaced'));
                if (_old.parentNode) _old.parentNode.removeChild(_old);
            }

            var _iconColor = { success: '#a5dc86', error: '#f27474', warning: '#f8bb86', info: '#3fc3ee' }[opts.icon] || '#3fc3ee';
            var _iconChar = { success: '✓', error: '✕', warning: '!', info: 'i' }[opts.icon] || 'i';

            var overlay = doc.createElement('div');
            overlay.id = 'cxai-alert-overlay';
            overlay.style.cssText = 'position:fixed;z-index:2147483647;top:0;left:0;right:0;bottom:0;background:rgba(0,0,0,.4);display:flex;align-items:center;justify-content:center;font-family:system-ui,-apple-system,"Segoe UI","PingFang SC","Microsoft YaHei",sans-serif;';

            var box = doc.createElement('div');
            box.style.cssText = 'background:#fff;border-radius:12px;box-shadow:0 12px 40px rgba(0,0,0,.2);width:360px;max-width:calc(100vw - 40px);padding:28px 24px 20px;text-align:center;box-sizing:border-box;';

            var iconEl = doc.createElement('div');
            iconEl.style.cssText = 'width:64px;height:64px;line-height:64px;margin:0 auto 16px;border-radius:50%;background:' + _iconColor + ';color:#fff;font-size:34px;font-weight:bold;';
            iconEl.textContent = _iconChar;

            var titleEl = doc.createElement('div');
            titleEl.style.cssText = 'font-size:18px;font-weight:600;color:#333;margin-bottom:10px;';
            titleEl.textContent = opts.title || '提示';

            var textEl = doc.createElement('div');
            textEl.style.cssText = 'font-size:14px;color:#666;line-height:1.6;margin-bottom:22px;word-break:break-all;';
            if (opts.html) textEl.innerHTML = opts.html;
            else textEl.textContent = opts.text || '';

            var btn = doc.createElement('button');
            btn.style.cssText = 'min-width:120px;padding:10px 24px;border:none;border-radius:8px;background:' + (opts.confirmColor || '#7066e0') + ';color:#fff;font-size:15px;font-weight:500;cursor:pointer;';
            btn.textContent = opts.confirmText || '好的';
            btn.addEventListener('click', function (event) {
                if (opts.requireTrusted && !event.isTrusted) return;
                try { overlay.parentNode.removeChild(overlay); } catch (_) { /* empty */ }
                resolve(true);
            });
            overlay.addEventListener('cxai-alert-replaced', function () { resolve(false); }, { once: true });

            if (opts.showCancel) {
                box.appendChild(iconEl); box.appendChild(titleEl); box.appendChild(textEl);
                var btnRow = doc.createElement('div');
                btnRow.style.cssText = 'display:flex;gap:12px;justify-content:center;';
                var cancelBtn = doc.createElement('button');
                cancelBtn.style.cssText = 'min-width:120px;padding:10px 24px;border:none;border-radius:8px;background:#aaa;color:#fff;font-size:15px;font-weight:500;cursor:pointer;';
                cancelBtn.textContent = opts.cancelText || '稍后提醒';
                cancelBtn.addEventListener('click', function () {
                    try { overlay.parentNode.removeChild(overlay); } catch (_) { /* empty */ }
                    resolve(false);
                });
                btnRow.appendChild(cancelBtn); btnRow.appendChild(btn);
                box.appendChild(btnRow);
            } else {
                box.appendChild(iconEl); box.appendChild(titleEl); box.appendChild(textEl); box.appendChild(btn);
            }
            overlay.appendChild(box);
            doc.body.appendChild(overlay);
            win.setTimeout(function () { try { overlay.style.opacity = '1'; } catch (_) { /* empty */ } }, 0);
        } catch (e) {
            if (opts.requireTrusted) { resolve(false); return; }
            // 极端情况下兜底到原生弹窗
            try { alert((opts.title || '') + '\n' + (opts.text || '')); } catch (_) { /* empty */ }
            resolve(true);
        }
    });
}

// Swal 弹窗 CSS 兜底：@require 的 sweetalert2.all 在部分扩展/浏览器组合下样式注入失败
// （现象：弹窗 HTML 裸渲染占满整页——大对勾图标撑满一屏）。此处主动注入一份核心样式双保险。
function cxaiEnsureSwalCss() {
    try {
        if (typeof document === 'undefined' || !document.head) return;
        if (document.getElementById('cxai-swal-css-fallback')) return;
        // 若 Swal 的 container 样式已生效（探测方式：临时查 head 中含 swal2-container 的 style），则跳过
        var _hasSwalCss = false;
        try {
            var _styles = document.head.querySelectorAll('style');
            for (var _si = 0; _si < _styles.length; _si++) {
                if ((_styles[_si].textContent || '').indexOf('.swal2-container') !== -1) { _hasSwalCss = true; break; }
            }
        } catch (_e) { /* empty */ }
        var css = '' +
            '.swal2-container{display:grid;position:fixed;z-index:1060;top:0;right:0;bottom:0;left:0;box-sizing:border-box;grid-template-areas:"top-start top top-end" "center-start center center-end" "bottom-start bottom bottom-end";grid-template-rows:minmax(100%,auto) minmax(0,1fr);padding:.625em;overflow-x:hidden;transition:background-color .1s;background-color:rgba(0,0,0,.4);-webkit-overflow-scrolling:touch}' +
            '.swal2-container.swal2-backdrop-show,.swal2-popup.swal2-noanimation{background:rgba(0,0,0,.4)}' +
            '.swal2-container.swal2-top-end>.swal2-popup,.swal2-container.swal2-top>.swal2-popup{grid-column:2;grid-row:1;align-self:start;justify-self:center;margin:1.6em auto 0}' +
            '.swal2-container.swal2-center>.swal2-popup{grid-column:2;align-self:center;justify-self:center;grid-row:2}' +
            '.swal2-popup{display:none;position:relative;box-sizing:border-box;grid-template-columns:minmax(0,5em);width:32em;max-width:100%;padding:0 0 1.25em;border:none;border-radius:5px;background:#fff;color:#545454;font-family:inherit;font-size:1rem;text-align:center;box-shadow:0 0 20px rgba(0,0,0,.15);overflow-x:hidden}' +
            '.swal2-popup.swal2-modal,.swal2-popup.swal2-show{display:grid}' +
            '.swal2-title{position:relative;max-width:60%;margin:1.3em 1em .3em;padding:0;font-size:1.125em;font-weight:600;text-align:center;text-transform:none;word-wrap:break-word;color:#595959}' +
            '.swal2-html-container{display:flex;position:relative;justify-content:center;margin:1em 1.6em .3em;padding:0;overflow:auto;color:#545454;font-size:1.125em;font-weight:400;line-height:normal;text-align:center;word-wrap:break-word;word-break:break-word;z-index:1}' +
            '.swal2-actions{display:flex;z-index:1;box-sizing:border-box;flex-wrap:wrap;align-items:center;justify-content:center;width:auto;margin:1.25em auto 0;padding:0 1.6em}' +
            '.swal2-actions:not(.swal2-loading) .swal2-styled[disabled]{opacity:.4}' +
            '.swal2-styled{margin:.3125em;padding:.625em 1.1em;transition:box-shadow .1s;box-shadow:0 0 0 3px transparent;font-weight:500;border:0;border-radius:.25em;background:initial;color:#fff;font-size:1em;line-height:1.8125;cursor:pointer}' +
            '.swal2-styled.swal2-confirm{background-color:#7066e0}' +
            '.swal2-styled.swal2-cancel{background-color:#aaa}' +
            '.swal2-styled:focus{box-shadow:0 0 0 3px rgba(112,102,224,.5);outline:none}' +
            '.swal2-icon{display:flex;position:relative;box-sizing:content-box;justify-content:center;width:5em;height:5em;margin:2.5em auto .6em;border:.25em solid transparent;border-radius:50%;border-color:#4CAF50;font-family:inherit;line-height:5em;cursor:default;user-select:none}' +
            '.swal2-icon.swal2-success{border-color:#a5dc86;color:#a5dc86}' +
            '.swal2-icon.swal2-error{border-color:#f27474;color:#f27474}' +
            '.swal2-icon.swal2-info{border-color:#3fc3ee;color:#3fc3ee}' +
            '.swal2-icon.swal2-warning{border-color:#facea8;color:#f8bb86}' +
            '.swal2-icon .swal2-icon-content{display:flex;align-items:center;font-size:3.75em}' +
            '.swal2-success-circular-line,.swal2-success-ring{position:absolute;z-index:2;width:5em;height:5em;border-radius:50%;box-sizing:content-box}' +
            '.swal2-success-ring{border:.25em solid rgba(165,220,134,.3)}' +
            '.swal2-icon.swal2-success .swal2-success-circular-line{top:-.25em;left:-.25em;border:0.25em solid rgba(165,220,134,.3)}' +
            '.swal2-success-corrections,.swal2-icon.swal2-success [class^=swal2-success-corrections]{position:absolute;width:.75em;height:2.125em;transform:rotate(45deg);border-radius:.1em;background:#a5dc86}' +
            '.swal2-icon.swal2-success [class^=swal2-success-corrections][class$=corrections]{left:-.0625em;top:.4375em;transform:rotate(-45deg)}' +
            '.swal2-icon.swal2-error [class^=swal2-x-mark-line]{display:block;position:absolute;width:2.6925em;height:.3125em;border-radius:.125em;background:#f27474;top:2.3125em;}' +
            '.swal2-icon.swal2-error [class^=swal2-x-mark-line][class$=left]{left:1.0625em;transform:rotate(45deg)}' +
            '.swal2-icon.swal2-error [class^=swal2-x-mark-line][class$=right]{right:1em;transform:rotate(-45deg)}' +
            '.swal2-icon.swal2-info{border-color:#3fc3ee}.swal2-icon.swal2-info .swal2-icon-content{color:#3fc3ee}' +
            '.swal2-icon.swal2-warning .swal2-icon-content{color:#f8bb86}' +
            '.swal2-icon.swal2-success .swal2-icon-content{display:none}' +
            '.swal2-container .swal2-popup{grid-template-areas:"icon" "title" "html" "actions"}' +
            'body.swal2-height-auto{height:auto!important}';
        var styleEl = document.createElement('style');
        styleEl.id = 'cxai-swal-css-fallback';
        styleEl.textContent = css;
        document.head.appendChild(styleEl);
        if (!_hasSwalCss) console.log('[AI智脑Pro] 已注入 Swal 弹窗样式兜底（@require 的样式注入未生效）');
    } catch (e) { /* ignore */ }
}

function cxai_setQuestionStage(stage, message, meta) {
    meta = meta || cxai_currentQuestionMeta;
    if (!meta || !meta.questionRoot || meta.questionRoot.isConnected === false) return;
    var root = meta.questionRoot;
    var previous = _cxaiQuestionReview.get(root);
    if (previous && previous.meta === meta && (previous.stage === 'failed' || previous.stage === 'saved') &&
        stage !== 'failed' && stage !== 'saved') return;
    _cxaiQuestionReview.set(root, { meta: meta, stage: stage, message: String(message || '').slice(0, 180) });
    if (_cxaiQuestionReview.size > 100) _cxaiQuestionReview.delete(_cxaiQuestionReview.keys().next().value);
    cxai_renderQuestionReview();
}

function cxai_trackQuestion(meta, root) {
    meta.questionRoot = root || null;
    cxai_currentQuestionMeta = meta;
    cxai_setQuestionStage('identified', '', meta);
}

function cxai_recordFormulaForReview(text, meta) {
    if (!meta || !meta.questionRoot || typeof cxai_hasPreviewFormula !== 'function') return;
    if (localStorage.getItem('cxaiSetting.formulaRichEnabled') !== 'true') return;
    var item = _cxaiQuestionReview.get(meta.questionRoot);
    if (!item || item.meta !== meta || !cxai_hasPreviewFormula(String(text))) return;
    meta.formulaReviewText = String(text).slice(0, 4000);
    cxai_renderQuestionReview();
}

function cxai_renderQuestionReview() {
    var doc = document;
    try { if (top.document.getElementById('cxai-question-review')) doc = top.document; } catch (_) {}
    var list = doc.getElementById('cxai-question-review');
    if (!list) return;
    list.dataset.state = 'ready';
    if (!_cxaiQuestionReviewSection || _cxaiQuestionReviewSection.parentNode !== list) {
        var section = doc.createElement('div');
        _cxaiQuestionReviewSection = section;
        list.appendChild(section);
        window.addEventListener('pagehide', function () { section.remove(); }, { once: true });
    }
    var items = [];
    _cxaiQuestionReview.forEach(function (item, root) {
        if (root.isConnected === false) _cxaiQuestionReview.delete(root);
        else items.push(item);
    });
    var labels = { identified: '已识别', solving: '处理中', filled: '已写入', verified: '已核对', saving: '保存中',
        saved: '已保存', failed: '待核对', skipped: '已跳过' };
    var fragment = doc.createDocumentFragment();
    _cxaiQuestionReviewSection.hidden = !items.length;
    items.sort(function (a, b) { return Number(b.stage === 'failed') - Number(a.stage === 'failed'); });
    items.slice(0, 100).forEach(function (item) {
        var row = doc.createElement('div'), title = doc.createElement('div'), locate = doc.createElement('button');
        var meta = item.meta, root = meta.questionRoot;
        row.className = 'cxai-panel-row';
        row.style.gap = '6px';
        title.style.minWidth = '0';
        title.style.flex = '1';
        title.style.overflowWrap = 'anywhere';
        title.className = 'cxai-panel-label';
        title.textContent = (meta.index == null ? '' : '第' + (meta.index + 1) + '题 · ') +
            (meta.typeName || '题目') + ' · ' + (labels[item.stage] || '待核对');
        if (item.message) {
            var detail = doc.createElement('div');
            detail.className = 'cxai-panel-desc';
            detail.textContent = item.message;
            title.appendChild(detail);
        }
        row.appendChild(title);
        locate.type = 'button';
        locate.className = 'cxai-btn-secondary';
        locate.textContent = '↗';
        locate.title = '定位题目';
        locate.setAttribute('aria-label', '定位题目');
        locate.addEventListener('click', function () {
            if (root.isConnected && typeof root.scrollIntoView === 'function') root.scrollIntoView({ block: 'center' });
        });
        row.appendChild(locate);
        var content = meta.formulaReviewText || meta.questionText || '';
        if (localStorage.getItem('cxaiSetting.formulaRichEnabled') === 'true' &&
            typeof cxai_hasPreviewFormula === 'function' && cxai_hasPreviewFormula(content)) {
            var formula = doc.createElement('button');
            formula.type = 'button';
            formula.className = 'cxai-btn-secondary';
            formula.textContent = '∑';
            formula.title = '公式预览';
            formula.setAttribute('aria-label', '公式预览');
            formula.addEventListener('click', function () { cxai_showFormulaPreview(content, doc, root.ownerDocument); });
            row.appendChild(formula);
        }
        fragment.appendChild(row);
    });
    _cxaiQuestionReviewSection.replaceChildren(fragment);
}

function cxai_refreshAnswerSettingsVisibility(doc) {
    if (!doc) return;
    var enabled = localStorage.getItem('cxaiSetting.searchEnabled') !== 'false';
    Array.from(doc.querySelectorAll('[data-cxai-auto-setting]')).forEach(function (node) {
        node.hidden = !enabled;
        node.style.display = enabled ? '' : 'none';
    });
    var force = doc.getElementById('cxai-force-row');
    if (force) {
        var visible = enabled && localStorage.getItem('cxaiSetting.sub') === 'true';
        force.hidden = !visible;
        force.style.display = visible ? '' : 'none';
    }
    ['searchEnabled', 'sub'].forEach(function (key) {
        var toggle = doc.querySelector('.cxai-switch[data-key="' + key + '"]');
        if (toggle) toggle.classList.toggle('on', key === 'searchEnabled' ? enabled : localStorage.getItem('cxaiSetting.sub') === 'true');
    });
}

function cxai_refreshVisionConsent(doc) {
    var toggle = doc && doc.getElementById('cxai-vision-consent');
    if (!toggle || typeof cxai_visualModelAllowed !== 'function' || toggle.disabled) return;
    var config = cxaiGetProviderConfig();
    toggle.checked = !!cxai_visualModelAllowed(config);
    toggle.title = config.model ? '仅授权当前模型：' + config.model : '未选择模型';
    var label = doc.getElementById('cxai-vision-model-name');
    if (label) label.textContent = config.model || '未选择模型';
}

// Only explicit math delimiters are previewed. Markdown code spans/fences remain literal.
function cxai_splitPreviewFormula(source) {
    if (typeof source !== 'string' || !source || source.length > 32768) return [];
    var tokens = /`+|\\\(|\\\[|\$\$/g;
    var parts = [], plainStart = 0, count = 0;
    function escaped(index) {
        var start = index;
        while (index > 0 && source.charAt(index - 1) === '\\') index--;
        return (start - index) % 2 === 1;
    }
    for (var token; count < 13 && (token = tokens.exec(source));) {
        var open = token[0], start = token.index, inner = tokens.lastIndex;
        if (escaped(start)) continue;
        if (open.charAt(0) === '`') {
            var end = source.indexOf(open, inner);
            while (end >= 0 && (source.charAt(end - 1) === '`' || source.charAt(end + open.length) === '`')) {
                end = source.indexOf(open, end + open.length);
            }
            if (end >= 0) tokens.lastIndex = end + open.length;
            else if (open.length >= 3) break;
            continue;
        }
        if (open === '$$' && (source.charAt(start - 1) === '$' || source.charAt(inner) === '$')) continue;
        var close = open === '\\(' ? '\\)' : open === '\\[' ? '\\]' : '$$';
        var candidate = source.slice(inner, inner + 1202);
        var offset = candidate.indexOf(close);
        while (offset >= 0 && (escaped(inner + offset) || close === '$$' && (source.charAt(inner + offset - 1) === '$' || source.charAt(inner + offset + 2) === '$'))) {
            offset = candidate.indexOf(close, offset + close.length);
        }
        if (offset < 0) continue;
        if (open !== '$$') {
            var nested = candidate.indexOf(open);
            while (nested >= 0 && escaped(inner + nested)) nested = candidate.indexOf(open, nested + open.length);
            if (nested >= 0 && nested < offset) continue;
        }
        var tex = candidate.slice(0, offset).trim(), next = inner + offset + close.length;
        tokens.lastIndex = next;
        if (!tex) continue;
        if (start > plainStart) parts.push({ text: source.slice(plainStart, start) });
        parts.push({ text: source.slice(start, next), tex: tex, display: open !== '\\(' });
        plainStart = next;
        count++;
    }
    if (plainStart < source.length) parts.push({ text: source.slice(plainStart) });
    return parts;
}

function cxai_hasPreviewFormula(text) {
    return cxai_splitPreviewFormula(text).some(function (part) { return part.tex !== undefined; });
}

function cxai_isPreviewFormulaEnabled() {
    try { return localStorage.getItem('cxaiSetting.formulaRichEnabled') === 'true'; } catch (_) { return false; }
}

var _cxaiPreviewMathCommands = new Set(('frac dfrac tfrac cfrac binom tbinom dbinom sqrt overline underline widehat widetilde hat tilde bar vec dot ddot acute grave check breve mathring ' +
    'sum prod coprod int iint iiint oint lim limsup liminf log ln exp sin cos tan cot sec csc arcsin arccos arctan sinh cosh tanh ' +
    'left right middle big Big bigg Bigg bigl bigr Bigl Bigr biggl biggr Biggl Biggr langle rangle lbrace rbrace lvert rvert vert lVert rVert Vert ' +
    'alpha beta gamma delta epsilon varepsilon zeta eta theta vartheta iota kappa lambda mu nu xi pi varpi rho varrho sigma varsigma tau upsilon phi varphi chi psi omega Gamma Delta Theta Lambda Xi Pi Sigma Upsilon Phi Psi Omega ' +
    'pm mp times cdot div ast star circ bullet cap cup setminus emptyset varnothing in notin ni le leq ge geq ne neq equiv approx simeq sim cong propto subset supset subseteq supseteq ' +
    'infty partial nabla forall exists neg land lor therefore because angle degree perp parallel mid to mapsto implies iff gets leftarrow rightarrow leftrightarrow Leftarrow Rightarrow Leftrightarrow uparrow downarrow ' +
    'ldots cdots vdots ddots dots dotsb dotso dotsc dotsm text mathrm mathbf mathit mathsf mathtt mathbb mathcal mathfrak operatorname limits nolimits ' +
    'quad qquad enspace thinspace medspace thickspace negthinspace begin end textstyle displaystyle scriptstyle scriptscriptstyle').split(/\s+/));
var _cxaiPreviewMathEnvironments = new Set('matrix pmatrix bmatrix Bmatrix vmatrix Vmatrix smallmatrix cases aligned alignedat gathered split array'.split(' '));

function cxai_previewFormulaIsLocal(tex) {
    // Do not hand arbitrary TeX extension commands, macros, or links to a page renderer.
    if (typeof tex !== 'string' || tex.length > 1200 || /[\u0000-\u0008\u000b\u000c\u000e-\u001f]/.test(tex)) return false;
    var command = /\\([A-Za-z]+|[\s\S]|$)/g, token;
    while ((token = command.exec(tex))) {
        var name = token[1];
        if (!name) return false;
        if (!/^[A-Za-z]+$/.test(name)) {
            if (!/^[\\{}\[\]|,;:!%$&_#^/ \t]$/.test(name)) return false;
            continue;
        }
        if (!_cxaiPreviewMathCommands.has(name)) return false;
        if (name === 'begin' || name === 'end') {
            var environment = /^\s*\{([A-Za-z]+)\}/.exec(tex.slice(command.lastIndex));
            if (!environment || !_cxaiPreviewMathEnvironments.has(environment[1])) return false;
        }
    }
    return true;
}

var _cxaiPreviewMathNS = 'http://www.w3.org/1998/Math/MathML';
var _cxaiPreviewMathElements = new Set('math semantics mrow mi mn mo ms mtext mspace mfrac msqrt mroot mstyle mpadded mphantom menclose msup msub msubsup munder mover munderover mmultiscripts mprescripts none mtable mtr mtd'.split(' '));

function cxai_previewMathAttribute(name, value) {
    // Allow structural MathML attributes only, never href/src/style/id/class/event handlers.
    if (value.length > 120) return false;
    if (/^(?:displaystyle|stretchy|symmetric|fence|separator|accent|accentunder|movablelimits|largeop)$/.test(name)) return /^(?:true|false)$/.test(value);
    if (name === 'mathvariant') return /^(?:normal|bold|italic|bold-italic|double-struck|fraktur|bold-fraktur|script|bold-script|sans-serif|bold-sans-serif|sans-serif-italic|sans-serif-bold-italic|monospace)$/.test(value);
    if (name === 'form') return /^(?:prefix|infix|postfix)$/.test(value);
    if (name === 'scriptlevel') return /^[+-]?[0-6]$/.test(value);
    if (name === 'rowspan' || name === 'columnspan') return /^(?:[1-9]|1[0-2])$/.test(value);
    if (name === 'columnalign' || name === 'rowalign') return /^(?:left|right|center|top|bottom|baseline|axis)(?: (?:left|right|center|top|bottom|baseline|axis))*$/.test(value);
    if (name === 'notation') return /^(?:box|roundedbox|circle|left|right|top|bottom|updiagonalstrike|downdiagonalstrike|verticalstrike|horizontalstrike)(?: (?:box|roundedbox|circle|left|right|top|bottom|updiagonalstrike|downdiagonalstrike|verticalstrike|horizontalstrike))*$/.test(value);
    if (name === 'linethickness' && /^(?:thin|medium|thick)$/.test(value)) return true;
    if (!/^(?:width|height|depth|minsize|maxsize|lspace|rspace|linethickness|rowspacing|columnspacing)$/.test(name)) return false;
    return value.split(/\s+/).every(function (size) {
        var match = /^([+-]?(?:[0-9]+(?:\.[0-9]+)?|\.[0-9]+))(em|ex|mu|px|%)?$/.exec(size);
        return match && Math.abs(Number(match[1])) <= (match[2] === 'px' || match[2] === '%' ? 240 : 30);
    });
}

function cxai_buildPreviewMathML(markup, doc, display) {
    if (typeof markup !== 'string' || !markup || markup.length > 100000 || /<\s*[!?]/.test(markup)) return null;
    var win = doc.defaultView;
    var Parser = win && win.DOMParser || (typeof DOMParser !== 'undefined' && DOMParser);
    if (!Parser) return null;
    try {
        var parsed = new Parser().parseFromString(markup, 'application/xml');
        if (!parsed || parsed.getElementsByTagName('parsererror').length) return null;
        var found = parsed.getElementsByTagNameNS(_cxaiPreviewMathNS, 'math');
        if (found.length !== 1) return null;
        var count = 0, characters = 0;
        function clone(node, depth) {
            if (++count > 1600 || depth > 40) throw new Error('公式排版内容过长');
            if (node.nodeType === 3) {
                var text = String(node.nodeValue || '');
                characters += text.length;
                if (characters > 6000) throw new Error('公式排版内容过长');
                return doc.createTextNode(text);
            }
            if (node.nodeType !== 1) return null;
            if (node.namespaceURI !== _cxaiPreviewMathNS) throw new Error('未知公式标记');
            var tag = node.localName;
            if (tag === 'annotation' || tag === 'annotation-xml') return null;
            if (!_cxaiPreviewMathElements.has(tag) || (tag === 'math' && depth)) throw new Error('不支持的公式标记');
            var element = doc.createElementNS(_cxaiPreviewMathNS, tag);
            Array.from(node.attributes || []).forEach(function (attribute) {
                if (!attribute.namespaceURI && cxai_previewMathAttribute(attribute.name, attribute.value)) {
                    element.setAttribute(attribute.name, attribute.value);
                }
            });
            Array.from(node.childNodes || []).forEach(function (child) {
                var part = clone(child, depth + 1);
                if (part) element.appendChild(part);
            });
            return element;
        }
        var result = clone(found[0], 0);
        result.setAttribute('display', display ? 'block' : 'inline');
        return result;
    } catch (_) { return null; }
}

function cxai_previewFormulaRenderers(doc, sourceDocument) {
    var views = [], renderers = [], engines = new Set();
    function addView(view) { if (view && views.indexOf(view) === -1) views.push(view); }
    try { addView(sourceDocument && sourceDocument.defaultView); } catch (_) {}
    try { addView(doc.defaultView); } catch (_) {}
    try { if (typeof unsafeWindow !== 'undefined') addView(unsafeWindow); } catch (_) {}
    if (typeof globalThis !== 'undefined') addView(globalThis);
    views.forEach(function (view) {
        try {
            var katex = view.katex;
            if (katex && typeof katex.renderToString === 'function' && !engines.has(katex)) {
                engines.add(katex);
                renderers.push(function (part) {
                    return katex.renderToString(part.tex, {
                        output: 'mathml', displayMode: part.display, trust: false, throwOnError: true,
                        maxExpand: 200, maxSize: 30
                    });
                });
            }
            var mathjax = view.MathJax;
            if (mathjax && typeof mathjax.tex2mml === 'function' && !engines.has(mathjax)) {
                engines.add(mathjax);
                renderers.push(function (part) { return mathjax.tex2mml(part.tex, { display: part.display }); });
            }
        } catch (_) {}
    });
    return renderers;
}

var _cxaiActiveFormulaPreviews = new WeakMap();

function cxai_showFormulaPreview(text, ownerDocument, sourceDocument) {
    if (!cxai_isPreviewFormulaEnabled()) return false;
    var doc = ownerDocument || (typeof document !== 'undefined' && document);
    var parts = cxai_splitPreviewFormula(text);
    var formulaCount = parts.filter(function (part) { return part.tex !== undefined; }).length;
    if (!doc || !doc.body || !formulaCount) return false;
    var previous = _cxaiActiveFormulaPreviews.get(doc);
    if (previous) previous();
    var focusReturn = doc.activeElement;
    var dialog = doc.createElement('dialog');
    dialog.className = 'cxai-formula-preview mathjax_ignore tex2jax_ignore';
    dialog.setAttribute('aria-label', '公式预览');
    dialog.style.cssText = 'box-sizing:border-box;position:fixed;inset:0;margin:auto;width:min(560px,calc(100vw - 24px));height:max-content;max-height:calc(100vh - 24px);overflow:auto;z-index:2147483647;padding:16px;border:1px solid #cbd5e1;border-radius:8px;background:#fff;color:#0f172a;font:14px/1.6 system-ui,sans-serif;';
    var header = doc.createElement('div');
    header.style.cssText = 'display:flex;align-items:center;justify-content:space-between;gap:12px;margin-bottom:4px;';
    var title = doc.createElement('h2');
    title.style.cssText = 'margin:0;font:600 16px/1.4 system-ui,sans-serif;';
    title.textContent = '公式预览';
    var close = doc.createElement('button');
    close.type = 'button';
    close.setAttribute('aria-label', '关闭公式预览');
    close.title = '关闭';
    close.textContent = '×';
    close.style.cssText = 'box-sizing:border-box;width:32px;height:32px;padding:0;border:1px solid #cbd5e1;border-radius:6px;background:#fff;color:#0f172a;font:20px/1 system-ui;cursor:pointer;';
    header.appendChild(title);
    header.appendChild(close);
    var status = doc.createElement('div');
    status.setAttribute('role', 'status');
    status.style.cssText = 'color:#475569;font:13px/1.5 system-ui,sans-serif;margin:0 0 8px;';
    status.textContent = '正在排版…';
    var preview = doc.createElement('div');
    preview.style.cssText = 'white-space:pre-wrap;overflow-wrap:anywhere;overflow-x:auto;border-top:1px solid #e2e8f0;padding:8px 0;';
    var details = doc.createElement('details');
    details.hidden = true;
    details.style.cssText = 'border-top:1px solid #e2e8f0;padding-top:8px;color:#475569;';
    var summary = doc.createElement('summary');
    summary.textContent = '原文';
    var original = doc.createElement('pre');
    original.style.cssText = 'margin:4px 0 0;white-space:pre-wrap;overflow-wrap:anywhere;font:12px/1.5 ui-monospace,monospace;';
    original.textContent = text;
    details.appendChild(summary);
    details.appendChild(original);
    var work = [];
    parts.forEach(function (part) {
        if (part.tex === undefined) {
            preview.appendChild(doc.createTextNode(part.text));
            return;
        }
        var spot = doc.createElement('span');
        spot.textContent = part.text;
        preview.appendChild(spot);
        work.push({ part: part, spot: spot });
    });
    dialog.appendChild(header);
    dialog.appendChild(status);
    dialog.appendChild(preview);
    dialog.appendChild(details);
    var renderers = cxai_previewFormulaRenderers(doc, sourceDocument);
    var cursor = 0, rendered = 0, timer = null, disposed = false;
    function remove() {
        if (disposed) return;
        disposed = true;
        if (timer !== null) clearTimeout(timer);
        if (_cxaiActiveFormulaPreviews.get(doc) === remove) _cxaiActiveFormulaPreviews.delete(doc);
        if (dialog.open && typeof dialog.close === 'function') dialog.close();
        dialog.remove();
        if (focusReturn && focusReturn.isConnected && typeof focusReturn.focus === 'function') {
            focusReturn.focus({ preventScroll: true });
        }
    }
    function step() {
        if (disposed || dialog.isConnected === false) return remove();
        if (cursor >= work.length || cursor >= 12 || !renderers.length) {
            status.textContent = !renderers.length ? '本页没有可用的公式渲染器，已保留原文。' : rendered === work.length
                ? '已排版 ' + rendered + ' 个公式。' : '已排版 ' + rendered + ' / ' + work.length + ' 个公式，其余保留原文，请核对。';
            return;
        }
        var item = work[cursor++];
        if (cxai_previewFormulaIsLocal(item.part.tex)) {
            for (var i = 0; i < renderers.length; i++) {
                try {
                    var result = cxai_buildPreviewMathML(renderers[i](item.part), doc, item.part.display);
                    if (!result) continue;
                    item.spot.textContent = '';
                    item.spot.appendChild(result);
                    details.hidden = false;
                    rendered++;
                    break;
                } catch (_) {}
            }
        }
        timer = setTimeout(step, 0);
    }
    close.addEventListener('click', remove);
    dialog.addEventListener('close', remove);
    dialog.addEventListener('keydown', function (event) { if (event.key === 'Escape') remove(); });
    _cxaiActiveFormulaPreviews.set(doc, remove);
    doc.body.appendChild(dialog);
    try {
        if (typeof dialog.showModal === 'function') dialog.showModal();
        else dialog.setAttribute('open', '');
    } catch (_) { dialog.setAttribute('open', ''); }
    timer = setTimeout(step, 0);
    return true;
}

function cxai_showBox() {
    // 默认使用当前 document，后续根据面板实际 DOM 位置更新
    var _boxDoc = document;
    // 通用跨 document 查找 fallback：在 _boxDoc / top.document / document 里依次查找，确保控件总能被找到
    function _cxaiFindEl(id) {
        var docs = [_boxDoc];
        try { if (top.document !== _boxDoc) docs.push(top.document); } catch (_) { console.warn("[AI智脑Pro] 异常:", _.message); }
        try {
            if (document !== _boxDoc && document !== top.document) docs.push(document);
        } catch (_) { console.warn("[AI智脑Pro] 异常:", _.message); }
        for (var i = 0; i < docs.length; i++) {
            var el = docs[i].getElementById(id);
            if (el) return el;
        }
        return null;
    }
    function _cxaiFindAll(selector) {
        var docs = [_boxDoc];
        try { if (top.document !== _boxDoc) docs.push(top.document); } catch (_) { console.warn("[AI智脑Pro] 异常:", _.message); }
        try {
            if (document !== _boxDoc && document !== top.document) docs.push(document);
        } catch (_) { console.warn("[AI智脑Pro] 异常:", _.message); }
        for (var i = 0; i < docs.length; i++) {
            try {
                var els = docs[i].querySelectorAll(selector);
                if (els && els.length > 0) return els;
            } catch (e) { console.warn("[AI智脑Pro] 异常:", e.message); }
        }
        return []; // 返回空数组而非 null，避免调用方 .forEach 抛出 TypeError 导致后续事件绑定全部丢失
    }
    //公告
    var _noticeInTop;
    try { _noticeInTop = top.document.querySelector('#cxai-notice'); } catch (_) { _noticeInTop = undefined; }
    // #cxai-notice 在面板 box_html 内部，首次注入前 querySelector 返回 null（而非 undefined）。
    // 必须用 == null 同时匹配 null 与 undefined，否则顶层页面下面板永远不渲染。
    if (cxaiCfg.cxai_showBox && _noticeInTop == null) {
        // 注入/更新样式（每次页面加载都刷新，确保 CSS 修改立即生效）
        var _targetDoc = document;
        try { _targetDoc = top.document; } catch (_) { _targetDoc = document; }
        var styleEl = _targetDoc.getElementById('cxai-style');
        if (styleEl) {
            styleEl.remove();  // 先移除旧的，确保浏览器重新解析
        }
        styleEl = _targetDoc.createElement('style');
        styleEl.id = 'cxai-style';
        _targetDoc.head.appendChild(styleEl);
        styleEl.textContent = `
            /* === Dark Glass Side Panel — Raycast/Linear Style === */
            #cxai-float-root{position:fixed;left:0;top:20px;z-index:99999;display:flex;align-items:flex-start;gap:0;user-select:none;font-family:-apple-system,BlinkMacSystemFont,"Segoe UI","PingFang SC","Microsoft YaHei",sans-serif}
            #cxai-float-root.hidden-by-f9{display:none!important}
            /* Wrapper for trigger + log — vertical stack */
            #cxai-trigger-wrapper{display:flex;flex-direction:column;align-items:flex-end;gap:0;flex-shrink:0}
            /* Trigger Pill */
            #cxai-trigger-pill{width:32px;height:76px;background:rgba(15,15,26,.94);backdrop-filter:blur(24px) saturate(200%);-webkit-backdrop-filter:blur(24px) saturate(200%);border:1px solid rgba(255,255,255,.06);border-left:none;border-radius:0 10px 10px 0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:4px;cursor:pointer;box-shadow:4px 0 20px rgba(0,0,0,.35);flex-shrink:0;transition:background .2s,box-shadow .2s}
            #cxai-trigger-pill:hover{background:rgba(25,25,42,.96);box-shadow:8px 0 28px rgba(0,0,0,.45)}
            #cxai-trigger-pill.open{background:rgba(99,102,241,.12);border-color:rgba(99,102,241,.25)}
            .cxai-status-dot{width:8px;height:8px;border-radius:50%;background:#10b981;box-shadow:0 0 6px rgba(16,185,129,.5);flex-shrink:0;transition:all .25s ease}
            .cxai-status-dot.paused{background:#ef4444;box-shadow:0 0 6px rgba(239,68,68,.5)}
            .cxai-pause-pill-btn{width:20px;height:20px;border-radius:5px;border:1px solid rgba(251,191,36,.25);background:rgba(251,191,36,.08);color:#fbbf24;font-size:10px;cursor:pointer;display:flex;align-items:center;justify-content:center;transition:all .15s;flex-shrink:0;padding:0;margin-top:0}
            .cxai-pause-pill-btn:hover{background:rgba(251,191,36,.18)}
            .cxai-pause-pill-btn.paused{background:rgba(16,185,129,.12);border-color:rgba(16,185,129,.3);color:#10b981}
            .cxai-copy-pill-btn{width:20px;height:20px;border-radius:5px;border:1px solid rgba(129,140,248,.25);background:rgba(129,140,248,.08);color:#818cf8;font-size:11px;cursor:pointer;display:flex;align-items:center;justify-content:center;transition:all .15s;flex-shrink:0;padding:0;margin-top:0;line-height:1}
            .cxai-copy-pill-btn:hover{background:rgba(129,140,248,.18)}
            /* Side Panel */
            #cxai-side-panel{position:absolute;left:38px;top:0;width:360px;max-height:720px;background:rgba(15,15,26,.97);backdrop-filter:blur(40px) saturate(200%);-webkit-backdrop-filter:blur(40px) saturate(200%);border:1px solid rgba(255,255,255,.07);border-radius:14px;box-shadow:16px 0 56px rgba(0,0,0,.5),0 12px 40px rgba(0,0,0,.4);display:none;flex-direction:column;overflow:hidden}
            #cxai-side-panel.open{display:flex;animation:cxai-slide-in .22s cubic-bezier(.4,0,.2,1)}
            @keyframes cxai-slide-in{from{opacity:0;transform:translateX(-8px)}to{opacity:1;transform:translateX(0)}}
            .cxai-side-header{display:flex;align-items:center;justify-content:space-between;padding:12px 14px 10px;border-bottom:1px solid rgba(255,255,255,.05);flex-shrink:0}
            .cxai-side-title{font-size:13px;font-weight:600;color:rgba(226,232,240,.9);letter-spacing:.2px}
            .cxai-side-close{width:26px;height:26px;border-radius:7px;border:none;background:rgba(255,255,255,.03);color:rgba(226,232,240,.4);font-size:14px;cursor:pointer;display:flex;align-items:center;justify-content:center;transition:all .15s;flex-shrink:0}
            .cxai-side-close:hover{background:rgba(255,255,255,.08);color:rgba(226,232,240,.85)}
            /* Tabs */
            .cxai-side-tabs{display:flex;gap:2px;padding:6px 10px;border-bottom:1px solid rgba(255,255,255,.05);flex-shrink:0}
            .cxai-tab-btn{flex:1;padding:5px 2px;border:none;background:transparent;color:rgba(226,232,240,.32);font-size:10px;font-weight:500;cursor:pointer;border-radius:6px;transition:all .15s;text-align:center}
            .cxai-tab-btn:hover{color:rgba(226,232,240,.6);background:rgba(255,255,255,.02)}
            .cxai-tab-btn.active{color:#818cf8;background:rgba(99,102,241,.1)}
            /* Tab Content */
            .cxai-tab-content{flex:1;overflow-y:auto;padding:12px 14px;display:none}
            .cxai-tab-content.active{display:flex;flex-direction:column}
            #cxai-question-review:has(> div:not([hidden])) > .cxai-review-empty{display:none}
            .cxai-tab-content::-webkit-scrollbar{width:3px}
            .cxai-tab-content::-webkit-scrollbar-track{background:transparent}
            .cxai-tab-content::-webkit-scrollbar-thumb{background:rgba(255,255,255,.06);border-radius:2px}
            /* Switch */
            .cxai-switch{position:relative;width:38px;height:20px;background:rgba(255,255,255,.08);border-radius:10px;cursor:pointer;transition:background .2s ease;flex-shrink:0}
            .cxai-switch.on{background:#818cf8}
            .cxai-switch::after{content:'';position:absolute;top:2px;left:2px;width:16px;height:16px;background:#fff;border-radius:50%;box-shadow:0 1px 2px rgba(0,0,0,.3);transition:transform .2s cubic-bezier(.4,0,.2,1)}
            .cxai-switch.on::after{transform:translateX(18px)}
            /* Row */
            .cxai-panel-row{display:flex;align-items:center;justify-content:space-between;padding:9px 0;border-bottom:1px solid rgba(255,255,255,.03)}
            .cxai-panel-row:last-child{border-bottom:none}
            .cxai-panel-label{font-size:12px;color:rgba(226,232,240,.8);font-weight:500}
            .cxai-panel-desc{font-size:10px;color:rgba(226,232,240,.3);margin-top:1px}
            /* Input */
            .cxai-input{width:100%;padding:7px 9px;border:1px solid rgba(255,255,255,.07);border-radius:7px;background:rgba(255,255,255,.03);font-size:11px;color:rgba(226,232,240,.85);outline:none;margin-top:5px;transition:border-color .15s;box-sizing:border-box}
            .cxai-input:focus{border-color:#818cf8}
            .cxai-input::placeholder{color:rgba(226,232,240,.2)}
            /* Buttons */
            .cxai-btn-primary{padding:4px 8px;border-radius:5px;border:none;font-size:9px;font-weight:500;cursor:pointer;transition:all .15s;background:#818cf8;color:#fff}
            .cxai-btn-primary:hover{background:#6366f1}
            .cxai-btn-secondary{padding:4px 8px;border-radius:5px;border:1px solid rgba(255,255,255,.07);font-size:9px;font-weight:500;cursor:pointer;transition:all .15s;background:rgba(255,255,255,.03);color:rgba(226,232,240,.65)}
            .cxai-btn-secondary:hover{background:rgba(255,255,255,.06);color:rgba(226,232,240,.85)}
            /* Theme Buttons (in settings tab) */
            .cxai-theme-section{margin-bottom:12px}
            .cxai-theme-btns{display:flex;gap:6px;margin-top:4px}
            .cxai-theme-btn{flex:1;padding:5px 0;border-radius:8px;border:1px solid rgba(255,255,255,.07);font-size:11px;font-weight:500;cursor:pointer;transition:all .15s;background:rgba(255,255,255,.03);color:rgba(226,232,240,.65)}
            .cxai-theme-btn:hover{background:rgba(255,255,255,.06);color:rgba(226,232,240,.85);border-color:rgba(255,255,255,.12)}
            .cxai-theme-btn.active{background:#818cf8;color:#fff;border-color:#818cf8}
            /* Header Theme Toggle */
            .cxai-theme-toggle-btn{width:26px;height:26px;border-radius:6px;border:none;background:rgba(255,255,255,.04);color:rgba(226,232,240,.6);font-size:13px;cursor:pointer;display:flex;align-items:center;justify-content:center;transition:all .15s;flex-shrink:0}
            .cxai-theme-toggle-btn:hover{background:rgba(255,255,255,.08);color:rgba(226,232,240,.9)}
            /* Header Update Button */
            .cxai-update-btn{width:26px;height:26px;border-radius:6px;border:none;background:rgba(255,255,255,.04);color:rgba(226,232,240,.6);font-size:13px;cursor:pointer;display:flex;align-items:center;justify-content:center;transition:all .15s;flex-shrink:0}
            .cxai-update-btn:hover{background:rgba(255,255,255,.08);color:rgba(226,232,240,.9)}
            .cxai-update-btn.spinning .cxai-update-icon{display:inline-block;animation:cxai-spin 1s linear infinite}
            /* Theme Popover */
            .cxai-theme-popover{position:absolute;top:42px;right:42px;background:rgba(20,20,32,.98);backdrop-filter:blur(24px) saturate(200%);border:1px solid rgba(255,255,255,.08);border-radius:10px;padding:6px;display:none;flex-direction:column;gap:2px;z-index:100002;box-shadow:0 12px 40px rgba(0,0,0,.5);min-width:90px}
            .cxai-theme-popover.open{display:flex}
            .cxai-theme-popover-btn{display:flex;align-items:center;gap:6px;padding:6px 10px;border:none;border-radius:6px;background:transparent;color:rgba(226,232,240,.75);font-size:11px;cursor:pointer;transition:all .12s;text-align:left;white-space:nowrap}
            .cxai-theme-popover-btn:hover{background:rgba(255,255,255,.06);color:rgba(226,232,240,.95)}
            .cxai-theme-popover-btn.active{color:#818cf8;background:rgba(99,102,241,.1)}
            .cxai-theme-popover-btn .cxai-theme-icon{font-size:13px;width:18px;text-align:center}
            /* Light theme overrides for popover */
            [data-cxai-theme-light] .cxai-theme-popover{background:rgba(255,255,255,.98);border-color:rgba(0,0,0,.08);box-shadow:0 12px 40px rgba(0,0,0,.12)}
            [data-cxai-theme-light] .cxai-theme-toggle-btn{background:rgba(0,0,0,.04);color:rgba(30,30,40,.6)}
            [data-cxai-theme-light] .cxai-theme-toggle-btn:hover{background:rgba(0,0,0,.07);color:rgba(30,30,40,.85)}
            [data-cxai-theme-light] .cxai-update-btn{background:rgba(0,0,0,.04);color:rgba(30,30,40,.6)}
            [data-cxai-theme-light] .cxai-update-btn:hover{background:rgba(0,0,0,.07);color:rgba(30,30,40,.85)}
            [data-cxai-theme-light] .cxai-theme-popover-btn{color:rgba(30,30,40,.75)}
            [data-cxai-theme-light] .cxai-theme-popover-btn:hover{background:rgba(0,0,0,.05);color:rgba(30,30,40,.9)}
            [data-cxai-theme-light] .cxai-theme-popover-btn.active{color:#6366f1;background:rgba(99,102,241,.08)}
            /* Info Card */
            .cxai-info-card{padding:8px 10px;background:rgba(255,255,255,.02);border:1px solid rgba(255,255,255,.04);border-radius:8px;font-size:10px;color:rgba(226,232,240,.4);line-height:1.5;margin-bottom:10px}
            .cxai-info-card b{color:rgba(226,232,240,.7)}
            .cxai-uid{font-size:11px;color:rgba(226,232,240,.45);margin-bottom:6px}
            .cxai-uid b{color:rgba(226,232,240,.7)}
            /* Floating Log Bar — removed, logs only in panel tab */
            /* Side Panel */
            #cxai-log-panel{font-family:"SF Mono","Menlo","Consolas",monospace;padding:4px 8px;line-height:1.8}
            #cxai-log-panel::-webkit-scrollbar{width:3px}
            #cxai-log-panel::-webkit-scrollbar-track{background:transparent}
            #cxai-log-panel::-webkit-scrollbar-thumb{background:rgba(255,255,255,.06);border-radius:2px}
            #cxai-log-panel .cxai-log-line{display:flex;gap:3px;align-items:flex-start;padding:2px 0}
            #cxai-log-panel .cxai-log-time{color:rgba(255,255,255,.25);font-size:8px;min-width:40px;flex-shrink:0;white-space:nowrap}
            #cxai-log-panel .cxai-log-msg{color:rgba(255,255,255,.65);word-break:break-all;font-size:10px}
            #cxai-log-panel .cxai-log-msg.success{color:#34d399}
            #cxai-log-panel .cxai-log-msg.warn{color:#fbbf24}
            #cxai-log-panel .cxai-log-msg.error{color:#f87171}
            #cxai-log-panel .cxai-log-msg.info{color:#60a5fa}
            /* Thinking */
            #cxai-thinking{display:flex;align-items:center;gap:8px;padding:6px 0;margin-top:6px}
            .cxai-thinking-spinner{display:inline-block;width:11px;height:11px;border:2px solid rgba(255,255,255,.08);border-top-color:#818cf8;border-radius:50%;animation:cxai-spin .8s linear infinite}
            .cxai-thinking-text{font-size:10px;color:rgba(226,232,240,.4);font-weight:500}
            .cxai-thinking-dots{display:inline-flex;gap:3px;margin-left:2px}
            .cxai-thinking-dots i{width:3px;height:3px;border-radius:50%;background:#818cf8;opacity:.35;animation:cxai-dot 1.2s infinite ease-in-out both}
            .cxai-thinking-dots i:nth-child(2){animation-delay:.16s}
            .cxai-thinking-dots i:nth-child(3){animation-delay:.32s}
            @keyframes cxai-spin{to{transform:rotate(360deg)}}
            @keyframes cxai-dot{0%,80%,100%{transform:scale(.5);opacity:.25}40%{transform:scale(1);opacity:1}}
            /* ======== Theme Variants ======== */
            /* Light Theme */
            [data-cxai-theme-light] #cxai-trigger-pill{background:rgba(255,255,255,.92) !important;border-color:rgba(0,0,0,.08) !important;box-shadow:-4px 0 16px rgba(0,0,0,.08) !important}
            [data-cxai-theme-light] #cxai-trigger-pill:hover{background:#fff !important;box-shadow:-8px 0 24px rgba(0,0,0,.12) !important}
            [data-cxai-theme-light] #cxai-trigger-pill.open{background:rgba(99,102,241,.08) !important;border-color:rgba(99,102,241,.2) !important}
            [data-cxai-theme-light] .cxai-status-dot{background:#10b981 !important;box-shadow:0 0 6px rgba(16,185,129,.4) !important}
            [data-cxai-theme-light] .cxai-status-dot.paused{background:#ef4444 !important;box-shadow:0 0 6px rgba(239,68,68,.5) !important}
            [data-cxai-theme-light] .cxai-pause-pill-btn{border-color:rgba(251,191,36,.3) !important;background:rgba(251,191,36,.1) !important;color:#d97706 !important}
            [data-cxai-theme-light] .cxai-pause-pill-btn:hover{background:rgba(251,191,36,.2) !important}
            [data-cxai-theme-light] .cxai-pause-pill-btn.paused{background:rgba(239,68,68,.1) !important;border-color:rgba(239,68,68,.25) !important;color:#dc2626 !important}
            [data-cxai-theme-light] .cxai-copy-pill-btn{border-color:rgba(99,102,241,.3) !important;background:rgba(99,102,241,.1) !important;color:#4f46e5 !important}
            [data-cxai-theme-light] .cxai-copy-pill-btn:hover{background:rgba(99,102,241,.2) !important}
            [data-cxai-theme-light] #cxai-side-panel{background:rgba(255,255,255,.96) !important;border-color:rgba(0,0,0,.06) !important;box-shadow:-16px 0 40px rgba(0,0,0,.08),0 12px 32px rgba(0,0,0,.06)}
            [data-cxai-theme-light] .cxai-side-title{color:rgba(30,30,40,.9) !important}
            [data-cxai-theme-light] .cxai-side-close{background:rgba(0,0,0,.03) !important;color:rgba(30,30,40,.35) !important}
            [data-cxai-theme-light] .cxai-side-close:hover{background:rgba(0,0,0,.06) !important;color:rgba(30,30,40,.7) !important}
            [data-cxai-theme-light] .cxai-side-tabs{border-bottom-color:rgba(0,0,0,.06) !important}
            [data-cxai-theme-light] .cxai-tab-btn{color:rgba(30,30,40,.35) !important}
            [data-cxai-theme-light] .cxai-tab-btn:hover{color:rgba(30,30,40,.55) !important;background:rgba(0,0,0,.02) !important}
            [data-cxai-theme-light] .cxai-tab-btn.active{color:#6366f1 !important;background:rgba(99,102,241,.08) !important}
            [data-cxai-theme-light] .cxai-tab-content::-webkit-scrollbar-thumb{background:rgba(0,0,0,.08) !important}
            [data-cxai-theme-light] .cxai-switch{background:rgba(0,0,0,.08) !important}
            [data-cxai-theme-light] .cxai-switch.on{background:#6366f1 !important}
            [data-cxai-theme-light] .cxai-panel-row{border-bottom-color:rgba(0,0,0,.05) !important}
            [data-cxai-theme-light] .cxai-panel-label{color:rgba(30,30,40,.8) !important}
            [data-cxai-theme-light] .cxai-panel-desc{color:rgba(30,30,40,.3) !important}
            [data-cxai-theme-light] .cxai-input{background:rgba(0,0,0,.03) !important;border-color:rgba(0,0,0,.08) !important;color:rgba(30,30,40,.85) !important}
            [data-cxai-theme-light] .cxai-input:focus{border-color:#6366f1 !important}
            [data-cxai-theme-light] .cxai-input::placeholder{color:rgba(30,30,40,.25) !important}
            [data-cxai-theme-light] .cxai-btn-primary{background:#6366f1 !important;color:#fff !important}
            [data-cxai-theme-light] .cxai-btn-primary:hover{background:#4f46e5 !important}
            [data-cxai-theme-light] .cxai-btn-secondary{border-color:rgba(0,0,0,.08) !important;background:rgba(0,0,0,.03) !important;color:rgba(30,30,40,.6) !important}
            [data-cxai-theme-light] .cxai-btn-secondary:hover{background:rgba(0,0,0,.05) !important;color:rgba(30,30,40,.8) !important}
            [data-cxai-theme-light] .cxai-theme-btn{border-color:rgba(0,0,0,.08) !important;background:rgba(0,0,0,.03) !important;color:rgba(30,30,40,.6) !important}
            [data-cxai-theme-light] .cxai-theme-btn:hover{background:rgba(0,0,0,.05) !important;color:rgba(30,30,40,.8) !important;border-color:rgba(0,0,0,.12) !important}
            [data-cxai-theme-light] .cxai-theme-btn.active{background:#6366f1 !important;color:#fff !important;border-color:#6366f1 !important}
            [data-cxai-theme-light] .cxai-info-card{background:rgba(0,0,0,.02) !important;border-color:rgba(0,0,0,.05) !important}
            [data-cxai-theme-light] .cxai-info-card b{color:rgba(30,30,40,.7) !important}
            [data-cxai-theme-light] .cxai-uid{color:rgba(30,30,40,.45) !important}
            [data-cxai-theme-light] .cxai-uid b{color:rgba(30,30,40,.7) !important}
            [data-cxai-theme-light] #cxai-log-panel .cxai-log-time{color:rgba(0,0,0,.3) !important}
            [data-cxai-theme-light] #cxai-log-panel .cxai-log-msg{color:rgba(30,30,40,.7) !important}
            [data-cxai-theme-light] .cxai-thinking-text{color:rgba(30,30,40,.4) !important}
            /* 浅色主题：覆盖面板内所有 inline style 的深色颜色 */
            [data-cxai-theme-light] #cxai-side-panel label{color:rgba(30,30,40,.65) !important}
            [data-cxai-theme-light] #cxai-side-panel select{border-color:rgba(0,0,0,.12) !important;background:rgba(245,245,245,.9) !important;color:rgba(30,30,40,.85) !important}
            [data-cxai-theme-light] #cxai-side-panel select:focus{border-color:#6366f1 !important}
            [data-cxai-theme-light] #cxai-model-priority-list{border-color:rgba(0,0,0,.08) !important}
            [data-cxai-theme-light] #cxai-model-priority-list .cxai-priority-item{color:rgba(30,30,40,.75) !important;border-color:rgba(0,0,0,.06) !important}
            [data-cxai-theme-light] #cxai-side-panel .cxai-info-card{background:rgba(0,0,0,.02) !important;border-color:rgba(0,0,0,.05) !important;color:rgba(30,30,40,.8) !important}
            [data-cxai-theme-light] #cxai-side-panel .cxai-info-card b{color:rgba(30,30,40,.7) !important}
            [data-cxai-theme-light] #cxai-side-panel .cxai-uid{color:rgba(30,30,40,.45) !important}
            [data-cxai-theme-light] #cxai-side-panel .cxai-uid b{color:rgba(30,30,40,.7) !important}
            [data-cxai-theme-light] #cxai-dxs-login-area{border-color:rgba(0,0,0,.08) !important;background:rgba(0,0,0,.02) !important}
            [data-cxai-theme-light] #cxai-side-panel .cxai-log-line{border-bottom-color:rgba(0,0,0,.04) !important}
            [data-cxai-theme-light] #cxai-side-panel div[style*="border-bottom"]{border-bottom-color:rgba(0,0,0,.06) !important}
            [data-cxai-theme-light] #cxai-side-panel div[style*="border-top"]{border-top-color:rgba(0,0,0,.06) !important}
            [data-cxai-theme-light] #cxai-side-panel div[style*="background:rgba(255"]{background:rgba(0,0,0,.02) !important}
            [data-cxai-theme-light] #cxai-side-panel span[style*="color:rgba(170"]{color:rgba(30,30,40,.55) !important}
            [data-cxai-theme-light] #cxai-side-panel span[style*="color:rgba(200"]{color:rgba(30,30,40,.6) !important}
            [data-cxai-theme-light] #cxai-side-panel span[style*="color:rgba(160"]{color:rgba(30,30,40,.45) !important}
            [data-cxai-theme-light] #cxai-side-panel div[style*="color:rgba(226"]{color:rgba(30,30,40,.8) !important}
            /* Dark Theme (explicit, same as default) */
            [data-cxai-theme-dark] #cxai-trigger-pill{background:rgba(15,15,26,.94);border-color:rgba(255,255,255,.06);box-shadow:-4px 0 20px rgba(0,0,0,.35)}
            [data-cxai-theme-dark] #cxai-side-panel{background:rgba(15,15,26,.97);border-color:rgba(255,255,255,.07);box-shadow:-16px 0 56px rgba(0,0,0,.5),0 12px 40px rgba(0,0,0,.4)}
            [data-cxai-theme-dark] .cxai-side-title{color:rgba(226,232,240,.9)}
            [data-cxai-theme-dark] .cxai-side-close{background:rgba(255,255,255,.03);color:rgba(226,232,240,.4)}
            [data-cxai-theme-dark] .cxai-side-tabs{border-bottom-color:rgba(255,255,255,.05)}
            [data-cxai-theme-dark] .cxai-tab-btn{color:rgba(226,232,240,.32)}
            [data-cxai-theme-dark] .cxai-tab-btn.active{color:#818cf8;background:rgba(99,102,241,.1)}
            [data-cxai-theme-dark] .cxai-panel-label{color:rgba(226,232,240,.8)}
            [data-cxai-theme-dark] .cxai-panel-desc{color:rgba(226,232,240,.3)}
            [data-cxai-theme-dark] .cxai-input{background:rgba(255,255,255,.03);border-color:rgba(255,255,255,.07);color:rgba(226,232,240,.85)}
            [data-cxai-theme-dark] .cxai-input::placeholder{color:rgba(226,232,240,.2)}
            [data-cxai-theme-dark] #cxai-log-panel .cxai-log-time{color:rgba(255,255,255,.25)}
            [data-cxai-theme-dark] #cxai-log-panel .cxai-log-msg{color:rgba(255,255,255,.65)}
            [data-cxai-theme-dark] .cxai-thinking-text{color:rgba(226,232,240,.4)}
            /* 模型管理弹窗主题 */
            #cxai-model-manager-overlay[data-cxai-theme="dark"]{background:rgba(0,0,0,.55)}
            #cxai-model-panel{background:#1e1e2e;border:1px solid rgba(255,255,255,.08);box-shadow:0 24px 64px rgba(0,0,0,.5)}
            #cxai-model-manager-overlay[data-cxai-theme="dark"] #cxai-model-panel{background:#1e1e2e;color:rgba(226,232,240,.9)}
            #cxai-model-manager-overlay[data-cxai-theme="dark"] #cxai-model-panel *{color:rgba(226,232,240,.8) !important}
            #cxai-model-manager-overlay[data-cxai-theme="light"]{background:rgba(0,0,0,.3)}
            #cxai-model-manager-overlay[data-cxai-theme="light"] #cxai-model-panel{background:#fff !important;color:rgba(30,30,40,.9) !important;border-color:rgba(0,0,0,.08) !important;box-shadow:0 24px 64px rgba(0,0,0,.15) !important}
            #cxai-model-manager-overlay[data-cxai-theme="light"] #cxai-model-panel *{color:rgba(30,30,40,.8) !important}
            #cxai-model-manager-overlay[data-cxai-theme="light"] #cxai-model-panel input[type="text"],#cxai-model-manager-overlay[data-cxai-theme="light"] #cxai-model-panel input[type="password"],#cxai-model-manager-overlay[data-cxai-theme="light"] #cxai-model-panel input[type="number"]{background:rgba(0,0,0,.03) !important;border-color:rgba(0,0,0,.1) !important;color:rgba(30,30,40,.85) !important}
            #cxai-model-manager-overlay[data-cxai-theme="light"] #cxai-model-panel label{color:rgba(30,30,40,.7) !important}
            #cxai-model-manager-overlay[data-cxai-theme="light"] #cxai-model-panel button{background:rgba(0,0,0,.05) !important;border-color:rgba(0,0,0,.1) !important;color:rgba(30,30,40,.6) !important}
            #cxai-model-manager-overlay[data-cxai-theme="light"] #cxai-model-panel button:hover{background:rgba(0,0,0,.08) !important}
            #cxai-model-manager-overlay[data-cxai-theme="light"] #cxai-model-panel div[style*="border-bottom"]{border-bottom-color:rgba(0,0,0,.08) !important}
            #cxai-model-manager-overlay[data-cxai-theme="light"] #cxai-model-panel div[style*="border-top"]{border-top-color:rgba(0,0,0,.08) !important}
            `;
        var box_html = `
            <div id="cxai-float-root">
                <div id="cxai-trigger-wrapper">
                    <div id="cxai-trigger-pill" title="AI 智脑 Pro — 点击展开">
                        <div class="cxai-status-dot"></div>
                        <button id="cxai-pause-pill-btn" class="cxai-pause-pill-btn" title="暂停/继续所有刷课和答题任务">⏸</button>
                        <button id="cxai-copy-pill-btn" class="cxai-copy-pill-btn" title="复制当前页面题目">📋</button>
                    </div>
                </div>
                <div id="cxai-side-panel">
                    <div class="cxai-side-header">
                        <span class="cxai-side-title">AI 智脑 Pro</span>
                        <div style="display:flex;align-items:center;gap:6px;">
                            <button class="cxai-theme-toggle-btn" id="cxai-theme-toggle-btn" title="切换主题">🌓</button>
                            <button class="cxai-update-btn" id="cxai-update-btn" title="检查更新"><span class="cxai-update-icon">🔄</span></button>
                            <button class="cxai-side-close" id="cxai-close-panel">&times;</button>
                        </div>
                    </div>
                    <!-- Theme Popover -->
                    <div class="cxai-theme-popover" id="cxai-theme-popover">
                        <button class="cxai-theme-btn cxai-theme-popover-btn" data-theme="auto"><span class="cxai-theme-icon">🌓</span> 自动</button>
                        <button class="cxai-theme-btn cxai-theme-popover-btn" data-theme="light"><span class="cxai-theme-icon">☀️</span> 浅色</button>
                        <button class="cxai-theme-btn cxai-theme-popover-btn" data-theme="dark"><span class="cxai-theme-icon">🌙</span> 深色</button>
                    </div>
                    <div class="cxai-side-tabs">
                        <button class="cxai-tab-btn active" data-tab="bank" title="题库设置">题库</button>
                        <button class="cxai-tab-btn" data-tab="settings" title="通用设置">设置</button>
                        <button class="cxai-tab-btn" data-tab="models" title="模型选择与切换">模型</button>
                        <button class="cxai-tab-btn" data-tab="review" title="待复核题目">复核</button>
                        <button class="cxai-tab-btn" data-tab="logs" title="运行日志">日志</button>
                    </div>
                    <!-- Tab: 题库 -->
                    <div class="cxai-tab-content active" id="tab-bank">
                        <!-- 答题节奏（控制每题作答后的等待间隔） -->
                        <div class="cxai-panel-row" style="margin-top:4px">
                            <div><div class="cxai-panel-label">题库答题间隔(秒)</div><div class="cxai-panel-desc">答完题库答案后每题停顿，与 AI 间隔独立</div></div>
                            <input class="cxai-input" type="number" id="cxaiSetting.time" value="2.5" step="0.5" min="0" max="60" style="width:52px;margin:0;text-align:center">
                        </div>
                        <!-- 题库开关 -->
                        <div class="cxai-panel-row" style="margin-top:8px">
                            <div><div class="cxai-panel-label">N1搜题</div><div class="cxai-panel-desc">高质量题库，需要 API Key</div></div>
                            <div class="cxai-switch on" data-key="n1Enabled"></div>
                        </div>
                        <input class="cxai-input" type="password" id="cxaiSetting.n1ApiKey" placeholder="N1搜题 API Key" autocomplete="new-password">
                        <button class="cxai-btn-primary" style="margin-top:7px;width:100%" id="cxai-get-n1-key-btn" title="打开 N1搜题用户中心，登录后在 API 密钥区域复制 Key">获取 N1搜题 Key</button>
                        <div class="cxai-panel-desc" style="margin-top:5px;line-height:1.5">登录/注册后在用户中心复制 API Key，回到本页粘贴即可</div>
                        <div class="cxai-panel-row" style="margin-top:8px">
                            <div><div class="cxai-panel-label">icodef.com 题库</div><div class="cxai-panel-desc">兜底题库，无需 Key，格式简单稳定</div></div>
                            <div class="cxai-switch on" data-key="icodefEnabled"></div>
                        </div>
                        <div class="cxai-panel-row" style="margin-top:8px">
                            <div><div class="cxai-panel-label">大学搜题酱题库</div><div class="cxai-panel-desc">需扫码登录，支持文字/图片搜题</div></div>
                            <div class="cxai-switch on" data-key="dxsEnabled"></div>
                        </div>
                        <!-- 大学搜题酱扫码登录（放在题库开关后面） -->
                        <div id="cxai-dxs-login-area" style="margin-top:8px;padding:8px;border:1px solid rgba(255,255,255,0.1);border-radius:8px;background:rgba(255,255,255,0.03)">
                            <div class="cxai-panel-label" style="margin-bottom:6px">大学搜题酱登录</div>
                            <button class="cxai-btn-primary" style="width:100%;margin-bottom:6px" id="cxai-dxs-login-btn">扫码登录</button>
                            <div id="cxai-dxs-qr-area" style="display:none;flex-direction:column;align-items:center;text-align:center">
                                <img id="cxai-dxs-qr-img" style="display:block;margin:0 auto;width:180px;height:180px;background:#fff;border-radius:8px;padding:4px" />
                                <div id="cxai-dxs-qr-fallback" style="display:none;margin-top:4px">
                                    <div style="font-size:10px;color:#aaa;margin-bottom:4px">二维码加载失败，请在手机浏览器打开：</div>
                                    <a id="cxai-dxs-qr-link" href="#" target="_blank" style="font-size:10px;color:#818cf8;word-break:break-all">链接</a>
                                </div>
                                <div style="font-size:11px;color:#aaa;margin-top:4px">请使用大学搜题酱 APP 扫码登录</div>
                                <div id="cxai-dxs-login-status" style="font-size:11px;color:#f60;margin-top:4px">等待扫码...</div>
                            </div>
                            <div id="cxai-dxs-login-ok" style="display:none;text-align:center;color:#0f0;font-size:11px">✅ 已登录（双击上方按钮可退出/重新登录）</div>
                        </div>
                    </div>
                    <!-- Tab: 设置 -->
                    <div class="cxai-tab-content" id="tab-settings">
                        <div id="cxai-notice">
                            <div class="cxai-uid">UID：<b id="cxai-uid-text">-</b></div>
                        </div>
                        <div id="cxai-userInfo" class="cxai-info-card"></div>
                        <div class="cxai-panel-row" title="关闭时不查询题库或模型，略过章节测验；课程自动翻页开启时继续下一页或下一节"><div><div class="cxai-panel-label">自动搜题（总开关）</div></div><div class="cxai-switch on" data-key="searchEnabled"></div></div>
                        <div id="cxai-auto-answer-settings" data-cxai-auto-setting style="display:none">
                            <div class="cxai-panel-row" title="仅控制图片题识别，不影响文字题"><div><div class="cxai-panel-label">自动图片题（仅识图）</div></div><div class="cxai-switch on" data-key="autoQuestionImage"></div></div>
                            <div class="cxai-panel-row"><div><div class="cxai-panel-label">模糊匹配</div></div><div class="cxai-switch on" data-key="fuzzyMatch"></div></div>
                            <div class="cxai-panel-row"><div><div class="cxai-panel-label">重做模式</div></div><div class="cxai-switch" data-key="redo"></div></div>
                            <div class="cxai-panel-row"><div><div class="cxai-panel-label">自动提交</div></div><div class="cxai-switch on" data-key="sub"></div></div>
                            <div class="cxai-panel-row" id="cxai-force-row"><div><div class="cxai-panel-label">强制提交</div></div><div class="cxai-switch" data-key="force"></div></div>
                            <div class="cxai-panel-row"><div><div class="cxai-panel-label">答案插入题目</div></div><div class="cxai-switch on" data-key="alterTitle"></div></div>
                            <div class="cxai-panel-row"><div><div class="cxai-panel-label">公式预览</div></div><div class="cxai-switch" data-key="formulaRichEnabled"></div></div>
                        </div>
                        <div class="cxai-panel-desc" style="margin-top:12px">课程</div>
                        <div class="cxai-panel-row" title="当前课程页处理完毕后进入下一页或下一节，不控制考试换题"><div><div class="cxai-panel-label">课程自动翻页</div></div><div class="cxai-switch on" data-key="courseAutoNavigate"></div></div>
                        <div class="cxai-panel-row">
                            <div><div class="cxai-panel-label">视频倍速</div></div>
                            <select class="cxai-input" id="cxaiSetting.rate" style="width:auto;padding:5px 22px 5px 8px;margin:0;font-size:11px">
                                <option value="1">1x</option><option value="1.25">1.25x</option><option value="1.5">1.5x</option><option value="2">2x</option>
                            </select>
                        </div>
                        <div class="cxai-panel-row"><div><div class="cxai-panel-label">文档阅读器滚动</div></div><div class="cxai-switch" data-key="documentReaderFallback"></div></div>
                        <div class="cxai-panel-desc" style="margin-top:12px">辅助工具</div>
                        <div class="cxai-panel-row"><div><div class="cxai-panel-label">字体解密</div></div><div class="cxai-switch on" data-key="decrypt"></div></div>
                        <div class="cxai-panel-row"><div><div class="cxai-panel-label">解锁粘贴</div></div><div class="cxai-switch" data-key="unlockPaste"></div></div>
                        <div id="cxai-thinking" style="display:none">
                            <div class="cxai-thinking-spinner"></div>
                            <span class="cxai-thinking-text">AI 思考中<span class="cxai-thinking-dots"><i></i><i></i><i></i></span></span>
                        </div>
                    </div>
                    <!-- Tab: 模型 -->
                    <div class="cxai-tab-content" id="tab-models">
                        <div id="cxai-userInfo-ai" class="cxai-info-card"></div>
                        <div style="margin-bottom:8px;">
                            <label style="font-size:11px;color:rgba(170,178,200,.65);display:block;margin-bottom:3px;">选择接口</label>
                            <select id="cxai-provider-select" style="width:100%;padding:8px 10px;font-size:12px;border-radius:8px;border:1px solid rgba(255,255,255,.09);background:rgba(0,0,0,.2);color:rgba(220,224,236,.86);margin-bottom:8px;box-sizing:border-box;cursor:pointer;"></select>
                            <label style="font-size:11px;color:rgba(170,178,200,.65);display:block;margin-bottom:3px;">选择模型</label>
                            <select id="cxai-model-select" style="width:100%;padding:8px 10px;font-size:12px;border-radius:8px;border:1px solid rgba(255,255,255,.09);background:rgba(0,0,0,.2);color:rgba(220,224,236,.86);box-sizing:border-box;cursor:pointer;"></select>
                        </div>
                        <div id="cxai-model-priority-list" style="margin-bottom:8px; max-height: 180px; overflow-y: auto; border: 1px solid rgba(255,255,255,.06); border-radius: 8px; padding: 4px;"></div>
                        <label class="cxai-panel-row" data-cxai-auto-setting title="只授权所选模型接收单题截图">
                            <span><span class="cxai-panel-label">允许当前模型接收题图</span><br><span class="cxai-panel-desc" id="cxai-vision-model-name"></span></span>
                            <input type="checkbox" id="cxai-vision-consent">
                        </label>
                        <div class="cxai-panel-row" style="margin-top:8px">
                            <div><div class="cxai-panel-label">AI 答题间隔(秒)</div><div class="cxai-panel-desc">答完 AI 答案后每题停顿，与题库间隔独立</div></div>
                            <input class="cxai-input" type="number" id="cxaiSetting.aiTime" value="2.5" step="0.5" min="0" max="60" style="width:52px;margin:0;text-align:center">
                        </div>
                        <div class="cxai-panel-row" style="margin-top:8px">
                            <div><div class="cxai-panel-label">AI 请求限流(秒)</div><div class="cxai-panel-desc">两次 AI 请求最小间隔，调大防被限流/封号</div></div>
                            <input class="cxai-input" type="number" id="cxaiSetting.reqIntervalTime" value="3" style="width:52px;margin:0;text-align:center">
                        </div>
                        <button id="cxai-manage-models-btn" class="cxai-btn-primary" style="width:100%" title="添加、编辑、删除自定义模型接口">管理模型</button>
                    </div>
                    <div class="cxai-tab-content" id="tab-review">
                        <div id="cxai-question-review"><p class="cxai-panel-desc cxai-review-empty">暂无题目记录</p></div>
                    </div>
                    <!-- Tab: 日志（面板内独立日志容器） -->
                    <div class="cxai-tab-content" id="tab-logs">
                        <div id="cxai-log-panel" style="flex:1;overflow-y:auto;display:flex;flex-direction:column;padding:4px 8px;font-size:9px;font-family:'SF Mono','Menlo','Consolas',monospace;line-height:1.8">
                            <div class="cxai-log-line"><span class="cxai-log-time">--:--:--</span><span class="cxai-log-msg info">等待题目加载...</span></div>
                        </div>
                    </div>
                </div>
            </div>
        `;
        $(_targetDoc.body).append(box_html);

        // 面板已注入 DOM，判断实际所在 document（top 或当前 iframe），后续所有控件查找都基于此
        _boxDoc = document;
        try {
            var _rootInTop = top.document.getElementById('cxai-float-root');
            var _rootInCurrent = document.getElementById('cxai-float-root');
            if (_rootInTop && !_rootInCurrent) {
                _boxDoc = top.document;
            } else if (_rootInCurrent && !_rootInTop) {
                _boxDoc = document;
            } else if (_rootInTop && _rootInCurrent) {
                _boxDoc = top.document;
            } else {
                _boxDoc = document;
            }
            console.log('[cxai] _boxDoc=' + (_boxDoc === top.document ? 'top.document' : 'document') + ' rootInTop=' + !!_rootInTop + ' rootInCurrent=' + !!_rootInCurrent);
        } catch (_) { console.warn("[AI智脑Pro] 异常:", _.message); }

        // 清理 HTML 模板中的"等待题目加载..."占位消息
        (function () {
            var doc;
            try { doc = top.document; } catch (_) { doc = document; }
            var el = doc.getElementById('cxai-log-panel');
            if (el) {
                var msg = el.querySelector('.cxai-log-msg');
                if (msg && msg.textContent.indexOf('等待题目加载') !== -1) {
                    msg.parentElement.remove();
                }
            }
        })();

        // 恢复 F9 隐藏状态
        (function () {
            var root = _cxaiFindEl('cxai-float-root');
            if (!root) return;
            if (localStorage.getItem('cxaiSetting.boxHidden') === 'true') {
                root.classList.add('hidden-by-f9');
            }
        })();

        // ======== 侧边面板开关 & Tab 切换 ========
        (function () {
            var pill = _cxaiFindEl('cxai-trigger-pill');
            var panel = _cxaiFindEl('cxai-side-panel');
            var closeBtn = _cxaiFindEl('cxai-close-panel');
            var tabBtns = _cxaiFindAll('.cxai-tab-btn');
            var tabContents = _cxaiFindAll('.cxai-tab-content');
            var panelOpen = false;

            function openPanel() {
                if (!panel) return;
                panel.classList.add('open');
                if (pill) pill.classList.add('open');
                panelOpen = true;
            }

            function closePanel() {
                if (!panel) return;
                panel.classList.remove('open');
                if (pill) pill.classList.remove('open');
                panelOpen = false;
            }

            function switchTab(tabName) {
                tabBtns.forEach(function (b) { b.classList.remove('active'); });
                tabContents.forEach(function (c) { c.classList.remove('active'); });
                var activeBtn = _cxaiFindAll('.cxai-tab-btn[data-tab="' + tabName + '"]')[0];
                var activeContent = _cxaiFindEl('tab-' + tabName);
                if (activeBtn) activeBtn.classList.add('active');
                if (activeContent) activeContent.classList.add('active');
                if (tabName === 'review') cxai_renderQuestionReview();
                // 切换到设置/模型 tab 时同步刷新当前模型显示，避免两个 tab 信息不一致
                if (tabName === 'settings' || tabName === 'models') {
                    cxai_refreshCurrentModelDisplay();
                }
            }

            // 点击触发按钮 → 切换面板
            if (pill) {
                pill.addEventListener('click', function (e) {
                    e.stopPropagation();
                    if (panelOpen) { closePanel(); } else { openPanel(); }
                });
            }

            // 关闭按钮
            if (closeBtn) {
                closeBtn.addEventListener('click', function (e) {
                    e.stopPropagation();
                    closePanel();
                });
            }

            // 检查更新按钮（动态查找 cxai_checkUpdate，因定义在主 IIFE 外部、绑定时尚未暴露）
            var updateBtn = _cxaiFindEl('cxai-update-btn');
            if (updateBtn) {
                updateBtn.addEventListener('click', function (e) {
                    e.stopPropagation();
                    // 点击时动态查找，此时脚本已全部执行完毕
                    var fn = cxaiPrivateBridge.checkUpdate;
                    if (!fn) {
                        cxaiAlert({ title: '检查更新功能尚未加载', icon: 'warning' });
                        return;
                    }
                    var curVer = cxaiPrivateBridge.version || '未知';
                    updateBtn.classList.add('spinning');
                    var safetyTimer = setTimeout(function() {
                        updateBtn.classList.remove('spinning');
                    }, 20000);
                    fn(true, function(hasUpdate, remoteVer, errMsg) {
                        clearTimeout(safetyTimer);
                        updateBtn.classList.remove('spinning');
                        if (hasUpdate) return; // cxai_showUpdateDialog 已弹出
                        if (typeof Swal !== 'undefined' && Swal.isVisible()) return; // 防重复
                        if (errMsg) {
                            cxaiAlert({ title: '检查更新失败', text: errMsg + '（可能是网络问题，GitHub 在国内访问不稳定）', icon: 'error', confirmColor: '#e74c3c' });
                        } else {
                            cxaiAlert({ title: '已是最新版本', text: '当前版本 ' + curVer + '（最新 ' + remoteVer + '）', icon: 'success', confirmColor: '#4CAF50' });
                        }
                    });
                });
            }

            // Tab 切换
            tabBtns.forEach(function (btn) {
                btn.addEventListener('click', function (e) {
                    e.stopPropagation();
                    switchTab(btn.getAttribute('data-tab'));
                });
            });

            // 点击外部关闭面板
            _boxDoc.addEventListener('click', function (e) {
                var root = _cxaiFindEl('cxai-float-root');
                if (root && !root.contains(e.target) && panelOpen) {
                    closePanel();
                }
            });
        })();

        // ======== 设置面板监听器 ========
        (function () {
            // UID
            var uidText = _cxaiFindEl('cxai-uid-text');
            if (uidText) {
                var _u = cxai_getCk('_uid') || cxai_getCk('UID');
                uidText.textContent = _u || '-';
            }
            // 通用设置开关
            var switchMap = {
                'sub': 'cxaiSetting.sub',
                'force': 'cxaiSetting.force',
                'alterTitle': 'cxaiSetting.alterTitle',
                'redo': 'cxaiSetting.redo',
                'fuzzyMatch': 'cxaiSetting.fuzzyMatch',
                'unlockPaste': 'cxaiSetting.unlockPaste',
                'searchEnabled': 'cxaiSetting.searchEnabled',
                'courseAutoNavigate': 'cxaiSetting.courseAutoNavigate',
                'decrypt': 'cxaiSetting.decrypt',
                'autoQuestionImage': 'cxaiSetting.autoQuestionImage',
                'formulaRichEnabled': 'cxaiSetting.formulaRichEnabled',
                'documentReaderFallback': 'cxaiSetting.documentReaderFallback',
                'n1Enabled': 'cxaiSetting.n1Enabled',
                'icodefEnabled': 'cxaiSetting.icodefEnabled',
                'dxsEnabled': 'cxaiSetting.dxsEnabled'
            };

            Object.keys(switchMap).forEach(function (key) {
                var sw = _cxaiFindAll('.cxai-switch[data-key="' + key + '"]')[0];
                var inputId = switchMap[key];
                if (!sw || !inputId) return;
                // 恢复状态
                var saved = localStorage.getItem(inputId);
                if (saved === 'true') {
                    sw.classList.add('on');
                } else if (saved === 'false') {
                    sw.classList.remove('on');
                } else {
                    // 默认值：开关 UI 与 localStorage 同步写入，避免"看起来开、实际没开"
                    var def = ['autoQuestionImage', 'searchEnabled', 'courseAutoNavigate', 'fuzzyMatch',
                        'alterTitle', 'decrypt', 'icodefEnabled', 'n1Enabled', 'dxsEnabled'].indexOf(key) !== -1;
                    if (def) {
                        sw.classList.add('on');
                        try { localStorage.setItem(inputId, 'true'); } catch (_) { console.warn("[AI智脑Pro] 异常:", _.message); }
                    } else {
                        sw.classList.remove('on');
                        try { localStorage.setItem(inputId, 'false'); } catch (_) { console.warn("[AI智脑Pro] 异常:", _.message); }
                    }
                }
                // 监听切换：自己翻转 class，不再依赖全局 iOS toggle
                sw.addEventListener('click', function () {
                    sw.classList.toggle('on');
                    var checked = sw.classList.contains('on');
                    try { localStorage.setItem(inputId, checked ? 'true' : 'false'); } catch (_) { /* empty */ }
                    cxai_refreshAnswerSettingsVisibility(_boxDoc);
                    // 特殊处理：各开关即时生效
                    if (inputId === 'cxaiSetting.unlockPaste') {
                        cxaiInitPasteBypassToggle(checked);
                    } else if (inputId === 'cxaiSetting.decrypt') {
                        cxai_logger(checked ? '字体解密已开启' : '字体解密已关闭', checked ? 'green' : 'gray');
                        if (checked) { try { cxai_decryptFont(); } catch (_) {} }
                    } else if (inputId === 'cxaiSetting.searchEnabled') {
                        cxai_applyAnswerSwitch(key, checked);
                        cxai_logger(checked ? '自动搜题总开关已开启' : '自动搜题已关闭：略过章节测验；课程自动翻页开启时继续，手动搜题不受影响', checked ? 'green' : 'gray');
                    } else if (inputId === 'cxaiSetting.courseAutoNavigate') {
                        if (checked) cxai_resumeStudyNavigation();
                        else cxai_stopStudyNavigation();
                        cxai_logger(checked ? '课程自动翻页已开启' : '课程自动翻页已关闭，保留当前页面', checked ? 'green' : 'gray');
                    } else if (inputId === 'cxaiSetting.autoQuestionImage') {
                        cxai_applyAnswerSwitch(key, checked);
                        cxai_logger(checked ? '自动图片题已开启（仍需授权当前视觉模型）' : '自动图片题已关闭：文字题不受影响，图片题留待核对', checked ? 'green' : 'gray');
                    } else if (inputId === 'cxaiSetting.sub') {
                        cxai_applyAnswerSwitch(key, checked);
                        cxai_logger(checked ? '自动提交已开启' : '自动提交已关闭', checked ? 'green' : 'gray');
                    } else if (inputId === 'cxaiSetting.force') {
                        cxai_logger(checked ? '强制提交已开启' : '强制提交已关闭', checked ? 'green' : 'gray');
                    } else if (inputId === 'cxaiSetting.fuzzyMatch') {
                        cxai_logger(checked ? '模糊匹配已开启' : '模糊匹配已关闭', checked ? 'green' : 'gray');
                    } else if (inputId === 'cxaiSetting.alterTitle') {
                        cxai_logger(checked ? '答案插入题目已开启' : '答案插入题目已关闭', checked ? 'green' : 'gray');
                    } else if (inputId === 'cxaiSetting.redo') {
                        cxai_logger(checked ? '重做模式已开启' : '重做模式已关闭', checked ? 'green' : 'gray');
                    } else if (inputId === 'cxaiSetting.n1Enabled') {
                        cxai_logger(checked ? 'N1搜题已启用' : 'N1搜题已关闭', checked ? 'green' : 'gray');
                        // 关闭时隐藏 N1搜题 API Key 输入框和获取按钮
                        var n1Input = _cxaiFindEl('cxaiSetting.n1ApiKey');
                        var n1Btn = _cxaiFindEl('cxai-get-n1-key-btn');
                        if (n1Input) n1Input.style.display = checked ? '' : 'none';
                        if (n1Btn) n1Btn.style.display = checked ? '' : 'none';
                    } else if (inputId === 'cxaiSetting.icodefEnabled') {
                        cxai_logger(checked ? 'icodef 题库已启用' : 'icodef 题库已关闭', checked ? 'green' : 'gray');
                    } else if (inputId === 'cxaiSetting.dxsEnabled') {
                        cxai_logger(checked ? '大学搜题酱题库已启用' : '大学搜题酱题库已关闭', checked ? 'green' : 'gray');
                        // 关闭时隐藏登录框，开启时显示登录框
                        var dxsLoginArea = _cxaiFindEl('cxai-dxs-login-area');
                        if (dxsLoginArea) {
                            dxsLoginArea.style.display = checked ? '' : 'none';
                        }
                    }
                });
            });
            cxai_refreshAnswerSettingsVisibility(_boxDoc);
            var visionToggle = _cxaiFindEl('cxai-vision-consent');
            if (visionToggle && typeof cxai_setVisualModelAllowed === 'function') {
                visionToggle.addEventListener('change', async function (event) {
                    if (!event.isTrusted) { cxai_refreshVisionConsent(_boxDoc); return; }
                    var config = cxaiGetProviderConfig(), checked = visionToggle.checked;
                    visionToggle.disabled = true;
                    try {
                        if (checked) {
                            var endpoint = new URL(config.provider && config.provider.endpoint);
                            if (!await cxaiAlert({ title: '授权发送单题截图',
                                text: config.model + '\n' + endpoint.origin, showCancel: true, cancelText: '取消',
                                confirmText: '仅授权此模型', icon: 'warning', requireTrusted: true })) return;
                            if (cxai_visualModelIdentity(config) !== cxai_visualModelIdentity(cxaiGetProviderConfig())) {
                                throw new Error('所选模型已变化，请重新授权');
                            }
                        }
                        await cxai_setVisualModelAllowed(config, checked);
                    } catch (error) {
                        cxai_logger('图片授权未更新：' + (error && error.message || '保存失败'), 'orange');
                    } finally {
                        visionToggle.disabled = false;
                        cxai_refreshVisionConsent(_boxDoc);
                    }
                });
                cxai_refreshVisionConsent(_boxDoc);
            }
            // 大学搜题酱登录区域初始显示/隐藏（与 dxsEnabled 开关同步）
            var _dxsLoginAreaInit = _cxaiFindEl('cxai-dxs-login-area');
            if (_dxsLoginAreaInit) {
                var _dxsEnabledInit = localStorage.getItem('cxaiSetting.dxsEnabled');
                _dxsLoginAreaInit.style.display = (_dxsEnabledInit === 'false') ? 'none' : '';
            }
            // N1搜题 API Key 输入框和按钮初始显示/隐藏（与 n1Enabled 开关同步）
            var _n1InputInit = _cxaiFindEl('cxaiSetting.n1ApiKey');
            var _n1BtnInit = _cxaiFindEl('cxai-get-n1-key-btn');
            if (_n1InputInit) _n1InputInit.style.display = (localStorage.getItem('cxaiSetting.n1Enabled') === 'false') ? 'none' : '';
            if (_n1BtnInit) _n1BtnInit.style.display = (localStorage.getItem('cxaiSetting.n1Enabled') === 'false') ? 'none' : '';
            // 输出题库开关初始状态，方便排查"跳过"问题
            var _bankSwitches = ['icodefEnabled', 'n1Enabled', 'dxsEnabled'];
            var _bankStatus = _bankSwitches.map(function(k) {
                return k + '=' + (localStorage.getItem('cxaiSetting.' + k) === 'true');
            }).join(' | ');
            console.log('[题库开关初始化] ' + _bankStatus);
            // 倍速下拉
            var rateSelect = _cxaiFindEl('cxaiSetting.rate');
            if (rateSelect) {
                rateSelect.value = localStorage.getItem('cxaiSetting.rate') || '1';
                rateSelect.addEventListener('change', function () {
                    localStorage.setItem('cxaiSetting.rate', rateSelect.value);
                    cxai_applyRateToCurrentMedia();
                });
            }
            // 搜题间隔
            var reqIntervalInput = _cxaiFindEl('cxaiSetting.reqIntervalTime');
            if (reqIntervalInput) {
                var savedInterval = localStorage.getItem('cxaiSetting.reqIntervalTime');
                var _initInterval = (savedInterval !== null && isFinite(parseInt(savedInterval, 10))) ? parseInt(savedInterval, 10) : (cxaiCfg.reqIntervalTime || 0);
                cxaiCfg.reqIntervalTime = _initInterval;  // 启动即应用存储值，避免「不碰输入框就不生效」
                reqIntervalInput.value = String(_initInterval);
                reqIntervalInput.addEventListener('input', function () {
                    var v = parseInt(reqIntervalInput.value, 10);
                    if (!isFinite(v) || v < 0) v = 0;
                    if (v > 60) v = 60;
                    localStorage.setItem('cxaiSetting.reqIntervalTime', String(v));
                    // 实时同步到内存配置（仅 AI 节流，不再联动每题间隔）
                    cxaiCfg.reqIntervalTime = v;
                    // 重置 throttle，使新间隔立即生效
                    if (typeof _cxaiNextAiAllowedAt !== 'undefined') {
                        _cxaiNextAiAllowedAt = Date.now();
                    }
                });
                reqIntervalInput.addEventListener('change', function () {
                    var v = parseInt(reqIntervalInput.value, 10);
                    if (!isFinite(v) || v < 0) v = 0;
                    if (v > 60) v = 60;
                    reqIntervalInput.value = String(v);
                    localStorage.setItem('cxaiSetting.reqIntervalTime', String(v));
                    cxaiCfg.reqIntervalTime = v;
                    if (typeof _cxaiNextAiAllowedAt !== 'undefined') {
                        _cxaiNextAiAllowedAt = Date.now();
                    }
                    cxai_logger('AI 请求限流已更新为 ' + v + ' 秒', 'green');
                });
            }
            // 题库答题间隔（题库界面控制，仅影响「题库答案」的每题停顿）
            var answerIntervalInput = _cxaiFindEl('cxaiSetting.time');
            if (answerIntervalInput) {
                var _savedTime = localStorage.getItem('cxaiSetting.time');
                if (_savedTime === null) {
                    var _legacy = localStorage.getItem('cxaiSetting.reqIntervalTime');
                    if (_legacy !== null) _savedTime = _legacy;
                }
                var _initTimeMs = (_savedTime !== null && isFinite(parseFloat(_savedTime)))
                    ? Math.min(60000, Math.round(parseFloat(_savedTime) * 1000)) : 2500;
                cxaiCfg.bankTime = _initTimeMs;  // 启动即应用存储值，避免「不碰输入框就不生效」
                answerIntervalInput.value = (_savedTime !== null && isFinite(parseFloat(_savedTime))) ? _savedTime : '2.5';
                console.log('[题库间隔初始化] localStorage=' + _savedTime + ' bankTime=' + cxaiCfg.bankTime + ' time(ms)=' + cxaiCfg.time);
                answerIntervalInput.addEventListener('input', function () {
                    var v = parseFloat(answerIntervalInput.value);
                    if (!isFinite(v) || v < 0) v = 0;
                    if (v > 60) v = 60;
                    localStorage.setItem('cxaiSetting.time', String(v));
                    cxaiCfg.bankTime = Math.min(60000, Math.round(v * 1000));
                    cxai_logger('题库答题间隔已更新为 ' + v + ' 秒（实际 ' + cxaiCfg.bankTime + ' ms）', 'green');
                });
                answerIntervalInput.addEventListener('change', function () {
                    var v = parseFloat(answerIntervalInput.value);
                    if (!isFinite(v) || v < 0) v = 0;
                    if (v > 60) v = 60;
                    answerIntervalInput.value = String(v);
                    localStorage.setItem('cxaiSetting.time', String(v));
                    cxaiCfg.bankTime = Math.min(60000, Math.round(v * 1000));
                    cxai_logger('题库答题间隔已更新为 ' + v + ' 秒（实际 ' + cxaiCfg.bankTime + ' ms）', 'green');
                });
            } else {
                console.warn('[题库间隔初始化] 未找到输入框 cxaiSetting.time，可能面板在 top 而当前 document 是 iframe');
            }
            // AI 答题间隔（模型界面控制，仅影响「AI 答案」的每题停顿，独立于题库间隔）
            var aiIntervalInput = _cxaiFindEl('cxaiSetting.aiTime');
            if (aiIntervalInput) {
                var _savedAi = localStorage.getItem('cxaiSetting.aiTime');
                var _initAiMs = (_savedAi !== null && isFinite(parseFloat(_savedAi)))
                    ? Math.min(60000, Math.round(parseFloat(_savedAi) * 1000)) : 2500;
                cxaiCfg.aiTime = _initAiMs;
                aiIntervalInput.value = (_savedAi !== null && isFinite(parseFloat(_savedAi))) ? _savedAi : '2.5';
                aiIntervalInput.addEventListener('input', function () {
                    var v = parseFloat(aiIntervalInput.value);
                    if (!isFinite(v) || v < 0) v = 0;
                    if (v > 60) v = 60;
                    localStorage.setItem('cxaiSetting.aiTime', String(v));
                    cxaiCfg.aiTime = Math.min(60000, Math.round(v * 1000));
                    cxai_logger('AI 答题间隔已更新为 ' + v + ' 秒', 'green');
                });
                aiIntervalInput.addEventListener('change', function () {
                    var v = parseFloat(aiIntervalInput.value);
                    if (!isFinite(v) || v < 0) v = 0;
                    if (v > 60) v = 60;
                    aiIntervalInput.value = String(v);
                    localStorage.setItem('cxaiSetting.aiTime', String(v));
                    cxaiCfg.aiTime = Math.min(60000, Math.round(v * 1000));
                    cxai_logger('AI 答题间隔已更新为 ' + v + ' 秒', 'green');
                });
            }
            // N1搜题 API Key
            var n1ApiKeyInput = _cxaiFindEl('cxaiSetting.n1ApiKey');
            if (n1ApiKeyInput) {
                n1ApiKeyInput.value = localStorage.getItem('cxaiSetting.n1ApiKey') || '';
                n1ApiKeyInput.addEventListener('input', function () {
                    localStorage.setItem('cxaiSetting.n1ApiKey', n1ApiKeyInput.value);
                });
            }
            // N1 获取 Key 按钮
            var getN1KeyBtn = _cxaiFindEl('cxai-get-n1-key-btn');
            if (getN1KeyBtn) {
                getN1KeyBtn.addEventListener('click', function () {
                    var n1KeyPage = 'https://tk.n1t.cn/user.php';
                    try {
                        if (typeof GM_openInTab === 'function') {
                            GM_openInTab(n1KeyPage, { active: true });
                        } else {
                            window.open(n1KeyPage, '_blank');
                        }
                    } catch (e) {
                        window.open(n1KeyPage, '_blank');
                    }
                });
            }
            // 大学搜题酱登录按钮
            var dxsLoginBtn = _cxaiFindEl('cxai-dxs-login-btn');
            if (dxsLoginBtn) {
                dxsLoginBtn.addEventListener('click', function () {
                    if (cxai_dxsIsLoggedIn()) {
                        cxai_logger('大学搜题酱已登录，双击按钮可退出/重新登录', 'orange');
                        return;
                    }
                    cxai_dxsLogin();
                });
                dxsLoginBtn.addEventListener('dblclick', function () {
                    if (!cxai_dxsIsLoggedIn()) return;
                    cxai_logger('大学搜题酱双击退出，准备重新扫码...', 'gray');
                    cxai_dxsLogout();
                    setTimeout(function () {
                        cxai_dxsLogin();
                    }, 100);
                });
                // 刷新页面后同步登录状态：如果已有 Cookie，显示"已登录"
                if (cxai_dxsIsLoggedIn()) {
                    _dxsSetLoggedInUI();
                }
            }
            // 模型管理按钮
            var manageModelsBtn = _cxaiFindEl('cxai-manage-models-btn');
            if (manageModelsBtn) {
                manageModelsBtn.addEventListener('click', function () {
                    cxai_showModelManager();
                });
            }
            // 悬浮胶囊暂停/继续按钮
            var pausePillBtn = _cxaiFindEl('cxai-pause-pill-btn');
            if (pausePillBtn) {
                pausePillBtn.addEventListener('click', function (e) {
                    e.stopPropagation();
                    try {
                        var next = !cxai_isPaused();
                        cxai_setPaused(next);
                        cxai_logger(next ? '⏸ 全部任务已暂停' : '▶ 全部任务已恢复', next ? 'warn' : 'success');
                    } catch (err) {
                        cxai_logger('暂停按钮异常: ' + err.message, 'error');
                    }
                });
                // 同步按钮初始状态（刷新页面后 UI 与 localStorage 一致）
                if (cxai_isPaused()) {
                    pausePillBtn.classList.add('paused');
                    pausePillBtn.innerHTML = '▶';
                    pausePillBtn.title = '当前已暂停，点击继续所有刷课和答题任务';
                    // 同步状态点颜色
                    var _initPill = _cxaiFindEl('cxai-trigger-pill');
                    if (_initPill) {
                        var _initDot = _initPill.querySelector('.cxai-status-dot');
                        if (_initDot) _initDot.classList.add('paused');
                    }
                }
            } else {
                cxai_logger('未找到暂停按钮 #cxai-pause-pill-btn', 'warn');
            }
            // 悬浮胶囊复制题目按钮
            var copyPillBtn = _cxaiFindEl('cxai-copy-pill-btn');
            if (copyPillBtn) {
                copyPillBtn.addEventListener('click', function (e) {
                    e.stopPropagation();
                    try {
                        if (typeof cxaiTriggerCopyFlow === 'function') {
                            cxai_logger('📋 触发复制题目...', 'info');
                            cxaiTriggerCopyFlow();
                        } else {
                            cxai_logger('复制题目功能未就绪 (cxaiTriggerCopyFlow 未定义)', 'warn');
                        }
                    } catch (err) {
                        cxai_logger('复制按钮异常: ' + err.message, 'error');
                    }
                });
            } else {
                cxai_logger('未找到复制按钮 #cxai-copy-pill-btn', 'warn');
            }
            // ======== 主题切换 ========
            (function () {
                var themeRoot = _cxaiFindEl('cxai-float-root');
                var themeBtns = _cxaiFindAll('.cxai-theme-popover-btn');
                if (!themeRoot || !themeBtns || themeBtns.length === 0) return;

                function getSavedTheme() {
                    try {
                        return localStorage.getItem('cxaiSetting.theme') || 'auto';
                    } catch (e) { return 'auto'; }
                }

                function applyTheme(theme) {
                    // 移除旧主题类
                    themeRoot.removeAttribute('data-cxai-theme-light');
                    themeRoot.removeAttribute('data-cxai-theme-dark');
                    themeRoot.removeAttribute('data-cxai-theme-auto');

                    var resolvedTheme = theme;
                    if (theme === 'light') {
                        themeRoot.setAttribute('data-cxai-theme-light', '');
                    } else if (theme === 'dark') {
                        themeRoot.setAttribute('data-cxai-theme-dark', '');
                    } else {
                        // auto: 跟随系统
                        themeRoot.setAttribute('data-cxai-theme-auto', '');
                        if (window.matchMedia('(prefers-color-scheme: dark)').matches) {
                            themeRoot.setAttribute('data-cxai-theme-dark', '');
                        } else {
                            themeRoot.setAttribute('data-cxai-theme-light', '');
                        }
                    }

                    // 同步弹窗主题
                    var _overlay = document.getElementById('cxai-model-manager-overlay');
                    if (_overlay) {
                        var _resolved = theme;
                        if (theme === 'auto') {
                            _resolved = window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
                        }
                        _overlay.setAttribute('data-cxai-theme', _resolved);
                    }
                    // 同步复制题目弹窗主题（弹窗挂在 top.document，需跨 iframe 查找）
                    try {
                        var _copyDoc;
                        try { _copyDoc = top.document; } catch(_) { _copyDoc = document; }
                        var _copyOverlay = _copyDoc.getElementById('cxai-copy-modal-overlay');
                        if (_copyOverlay) {
                            var _copyContent = _copyOverlay.querySelector('#cxai-copy-modal-content');
                            if (resolvedTheme === 'light') {
                                _copyOverlay.style.background = 'rgba(255,255,255,.85)';
                                if (_copyContent) {
                                    _copyContent.style.background = '#fff';
                                    _copyContent.style.border = '1px solid rgba(0,0,0,.08)';
                                    _copyContent.style.boxShadow = '0 12px 40px rgba(0,0,0,.12)';
                                    _copyContent.style.color = 'rgba(30,30,40,.9)';
                                }
                                var _view = _copyDoc.getElementById('cxai-copy-modal-view');
                                if (_view) {
                                    _view.style.background = '#fafafa';
                                    _view.style.border = '1px solid rgba(0,0,0,.06)';
                                    _view.style.color = 'rgba(30,30,40,.85)';
                                }
                                var _footer = _copyDoc.getElementById('cxai-copy-modal-footer');
                                if (_footer) {
                                    _footer.style.borderTop = '1px solid rgba(0,0,0,.06)';
                                }
                            } else {
                                _copyOverlay.style.background = 'rgba(0,0,0,.6)';
                                if (_copyContent) {
                                    _copyContent.style.background = '#1e1e2e';
                                    _copyContent.style.border = '1px solid rgba(255,255,255,.1)';
                                    _copyContent.style.boxShadow = '0 8px 32px rgba(0,0,0,.4)';
                                    _copyContent.style.color = 'rgba(210,216,234,.95)';
                                }
                                var _view2 = _copyDoc.getElementById('cxai-copy-modal-view');
                                if (_view2) {
                                    _view2.style.background = '#11111b';
                                    _view2.style.border = '1px solid rgba(255,255,255,.1)';
                                    _view2.style.color = 'rgba(210,216,234,.90)';
                                }
                                var _footer2 = _copyDoc.getElementById('cxai-copy-modal-footer');
                                if (_footer2) {
                                    _footer2.style.borderTop = '1px solid rgba(255,255,255,.05)';
                                }
                            }
                        }
                    } catch (e) { console.warn("[AI智脑Pro] 复制弹窗主题同步失败:", e.message); }

                    // 更新按钮状态
                    themeBtns.forEach(function (btn) {
                        btn.classList.toggle('active', btn.getAttribute('data-theme') === theme);
                    });

                    try { localStorage.setItem('cxaiSetting.theme', theme); } catch (e) { console.warn("[AI智脑Pro] 异常:", e && e.message || 'error'); }
                    // 广播主题变化给划词搜题模块
                    try { window.dispatchEvent(new CustomEvent('cxai-theme-change', { detail: { theme: theme } })); } catch (e) {}
                }

                // 初始化
                var savedTheme = getSavedTheme();
                applyTheme(savedTheme);

                // 监听按钮点击
                themeBtns.forEach(function (btn) {
                    btn.addEventListener('click', function () {
                        var theme = btn.getAttribute('data-theme');
                        if (theme) applyTheme(theme);
                    });
                });

                // 监听系统主题变化（仅 auto 模式）
                window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', function () {
                    if (getSavedTheme() === 'auto') {
                        applyTheme('auto');
                    }
                });
            })();
            // ======== 主题弹出层（右上角图标） ========
            (function () {
                var toggleBtn = _cxaiFindEl('cxai-theme-toggle-btn');
                var popover = _cxaiFindEl('cxai-theme-popover');
                if (!toggleBtn || !popover) return;

                var popoverBtns = popover.querySelectorAll('.cxai-theme-popover-btn');

                function getSavedTheme() {
                    try { return localStorage.getItem('cxaiSetting.theme') || 'auto'; } catch (e) { return 'auto'; }
                }

                function applyTheme(theme) {
                    var themeRoot = _cxaiFindEl('cxai-float-root');
                    if (!themeRoot) return;
                    themeRoot.removeAttribute('data-cxai-theme-light');
                    themeRoot.removeAttribute('data-cxai-theme-dark');
                    themeRoot.removeAttribute('data-cxai-theme-auto');
                    if (theme === 'light') {
                        themeRoot.setAttribute('data-cxai-theme-light', '');
                    } else if (theme === 'dark') {
                        themeRoot.setAttribute('data-cxai-theme-dark', '');
                    } else {
                        themeRoot.setAttribute('data-cxai-theme-auto', '');
                        if (window.matchMedia('(prefers-color-scheme: dark)').matches) {
                            themeRoot.setAttribute('data-cxai-theme-dark', '');
                        } else {
                            themeRoot.setAttribute('data-cxai-theme-light', '');
                        }
                    }
                    popoverBtns.forEach(function (btn) {
                        btn.classList.toggle('active', btn.getAttribute('data-theme') === theme);
                    });
                    try { localStorage.setItem('cxaiSetting.theme', theme); } catch (e) { console.warn("[AI智脑Pro] 异常:", e && e.message || 'error'); }
                }

                // 初始化弹出层按钮状态
                var savedTheme = getSavedTheme();
                popoverBtns.forEach(function (btn) {
                    btn.classList.toggle('active', btn.getAttribute('data-theme') === savedTheme);
                });

                // 切换弹出层显示
                toggleBtn.addEventListener('click', function (e) {
                    e.stopPropagation();
                    popover.classList.toggle('open');
                });

                // 点击弹出层内按钮
                popoverBtns.forEach(function (btn) {
                    btn.addEventListener('click', function (e) {
                        e.stopPropagation();
                        var theme = btn.getAttribute('data-theme');
                        if (theme) applyTheme(theme);
                        popover.classList.remove('open');
                    });
                });

                // 点击外部关闭弹出层
                _boxDoc.addEventListener('click', function (e) {
                    if (!popover.contains(e.target) && e.target !== toggleBtn) {
                        popover.classList.remove('open');
                    }
                });

                // 监听系统主题变化
                window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', function () {
                    if (getSavedTheme() === 'auto') applyTheme('auto');
                });
            })();
        })();
    } else {
    }
    let _u = cxai_getCk('_uid') || cxai_getCk('UID')
    // 更新 UID 显示
    var uidText = _cxaiFindEl('cxai-uid-text');
    if (uidText) uidText.textContent = _u || '-';

    // 渲染 Provider/模型 下拉选择器
    cxai_renderModelSelectors();
}


// =============== 模型管理弹窗（类似 WorkBuddy / Claude 风格） ===============

function cxai_showModelManager() {
    // 如果已存在则聚焦
    var existing = document.getElementById('cxai-model-manager-overlay');
    if (existing) { existing.style.display = 'flex'; return; }

    var overlay = document.createElement('div');
    overlay.id = 'cxai-model-manager-overlay';
    overlay.style.cssText = 'position:fixed;top:0;left:0;width:100%;height:100%;z-index:100001;display:flex;justify-content:center;align-items:center;backdrop-filter:blur(4px);';
    // 根据当前主题设置属性
    try {
        var _theme = localStorage.getItem('cxaiSetting.theme') || 'auto';
        if (_theme === 'auto') {
            _theme = window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
        }
        overlay.setAttribute('data-cxai-theme', _theme);
    } catch(e) { overlay.setAttribute('data-cxai-theme', 'dark'); }

    var providers = cxai_getCustomProviders();
    var aiAnswerEnabled = localStorage.getItem('cxaiSetting.aiAnswerEnabled') !== 'false';
    var enabledModels = cxai_getEnabledModels();
    var modelPriority = cxai_getModelPriority();

    // 自动补全：启用但不在优先级列表中的模型，追加到末尾
    if (enabledModels.length > 0) {
        var changed = false;
        for (var ep = 0; ep < enabledModels.length; ep++) {
            if (modelPriority.indexOf(enabledModels[ep]) === -1) {
                modelPriority.push(enabledModels[ep]);
                changed = true;
            }
        }
        if (changed) cxai_setModelPriority(modelPriority);
    }

    // 自动清理：移除已删除 provider 的残留条目（幽灵模型）
    var validKeys = [];
    providers.forEach(function (p) {
        (p.models || []).forEach(function (m) {
            validKeys.push(p.id + ':' + m);
        });
    });
    if (validKeys.length > 0) {
        var needSave = false;
        if (modelPriority.some(function(k) { return validKeys.indexOf(k) === -1; })) {
            modelPriority = modelPriority.filter(function(k) { return validKeys.indexOf(k) !== -1; });
            cxai_setModelPriority(modelPriority);
            needSave = true;
        }
        if (enabledModels.some(function(k) { return validKeys.indexOf(k) === -1; })) {
            enabledModels = enabledModels.filter(function(k) { return validKeys.indexOf(k) !== -1; });
            cxai_setEnabledModels(enabledModels);
            needSave = true;
        }
        if (needSave) {
            cxai_logger('已自动清理 ' + (modelPriority.length + enabledModels.length) + ' 个残留模型条目', 'info');
        }
    }

    // 按 modelPriority 对 providers 排序：有更高优先级模型的 provider 排在前面
    providers.sort(function (a, b) {
        var aMin = Infinity, bMin = Infinity;
        var aModels = (a.models || []).map(function (m) { return a.id + ':' + m; });
        var bModels = (b.models || []).map(function (m) { return b.id + ':' + m; });
        for (var k = 0; k < modelPriority.length; k++) {
            if (aModels.indexOf(modelPriority[k]) !== -1 && k < aMin) aMin = k;
            if (bModels.indexOf(modelPriority[k]) !== -1 && k < bMin) bMin = k;
        }
        if (aMin === Infinity && bMin === Infinity) return 0;
        if (aMin === Infinity) return 1;
        if (bMin === Infinity) return -1;
        return aMin - bMin;
    });

    var listHtml = '';
    if (providers.length === 0) {
        listHtml = '<div style="color:rgba(160,166,186,.5);font-size:12px;text-align:center;padding:20px 0;">暂无模型，请添加</div>';
    } else {
        for (var i = 0; i < providers.length; i++) {
            var p = providers[i];
            listHtml += '<div style="margin-bottom:10px;background:rgba(255,255,255,.02);border:1px solid rgba(255,255,255,.05);border-radius:10px;overflow:hidden;">';
            // Provider 头部：左侧文本，右侧按钮组固定宽度保证严格对齐
            listHtml += '<div style="display:flex;align-items:center;justify-content:flex-end;gap:4px;padding:10px 12px;background:rgba(255,255,255,.03);">';
            listHtml += '<div style="flex:1;min-width:0;overflow:hidden;margin-right:8px;">';
            listHtml += '<div style="font-size:13px;color:rgba(220,224,236,.9);font-weight:500;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">' + cxai_escapeHtml(p.name) + '</div>';
            listHtml += '<div style="font-size:11px;color:rgba(160,166,186,.55);margin-top:2px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">' + cxai_escapeHtml(p.endpoint) + '</div>';
            listHtml += '</div>';
            // 按钮组：只保留编辑+删除两个固定宽度按钮，天然同线对齐
            listHtml += '<button class="cxai-btn cxai-btn-secondary cxai-edit-provider" data-id="' + p.id + '" title="修改此模型的接口地址、Key 和模型列表" style="padding:5px 10px;font-size:10px;min-width:auto;border-radius:6px;flex-shrink:0;">编辑</button>';
            listHtml += '<button class="cxai-btn cxai-btn-secondary cxai-delete-provider" data-id="' + p.id + '" title="删除此模型配置（不可恢复）" style="padding:5px 10px;font-size:10px;min-width:auto;border-radius:6px;color:#f87171;border-color:rgba(248,113,113,.2);flex-shrink:0;">删除</button>';
            listHtml += '</div>';
            // 模型勾选列表
            if (p.models && p.models.length > 0) {
                // 按 modelPriority 排序：优先级列表中靠前的排前面，其余保持原顺序
                var inPriority = [];
                var notInPriority = [];
                for (var mp = 0; mp < p.models.length; mp++) {
                    var key = p.id + ':' + p.models[mp];
                    if (modelPriority.indexOf(key) !== -1) {
                        inPriority.push(p.models[mp]);
                    } else {
                        notInPriority.push(p.models[mp]);
                    }
                }
                inPriority.sort(function (a, b) {
                    var ia = modelPriority.indexOf(p.id + ':' + a);
                    var ib = modelPriority.indexOf(p.id + ':' + b);
                    return ia - ib;
                });
                var sortedModels = inPriority.concat(notInPriority);
                listHtml += '<div style="padding:6px 12px 10px 12px;border-top:1px solid rgba(255,255,255,.04);">';
                for (var m = 0; m < sortedModels.length; m++) {
                    var modelName = sortedModels[m];
                    var checked = enabledModels.indexOf(p.id + ':' + modelName) !== -1;
                    var rawKey = p.id + ':' + modelName;
                    listHtml += '<label style="display:flex;align-items:center;gap:6px;padding:3px 0;cursor:pointer;font-size:11px;color:rgba(200,204,218,.75);">';
                    listHtml += '<input type="checkbox" class="cxai-model-enabled-cb" data-provider="' + p.id + '" data-model="' + cxai_escapeHtml(modelName) + '"' + (checked ? ' checked' : '') + ' style="accent-color:#818cf8;width:13px;height:13px;cursor:pointer;">';
                    listHtml += '<span style="flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;">' + cxai_escapeHtml(modelName) + '</span>';
                    listHtml += '<span style="display:flex;gap:1px;flex-shrink:0;">';
                    listHtml += '<button type="button" class="cxai-priority-up" data-raw-key="' + rawKey + '" style="background:rgba(255,255,255,.05);border:1px solid rgba(255,255,255,.08);color:rgba(200,204,218,.5);border-radius:3px;padding:1px 4px;font-size:9px;line-height:1;cursor:pointer;display:flex;align-items:center;justify-content:center;">▲</button>';
                    listHtml += '<button type="button" class="cxai-priority-down" data-raw-key="' + rawKey + '" style="background:rgba(255,255,255,.05);border:1px solid rgba(255,255,255,.08);color:rgba(200,204,218,.5);border-radius:3px;padding:1px 4px;font-size:9px;line-height:1;cursor:pointer;display:flex;align-items:center;justify-content:center;">▼</button>';
                    listHtml += '</span>';
                    listHtml += '</label>';
                }
                listHtml += '</div>';
            }
            listHtml += '</div>';
        }
    }

    overlay.innerHTML = '<div id="cxai-model-panel" style="width:520px;max-width:92vw;max-height:85vh;border-radius:14px;display:flex;flex-direction:column;overflow:hidden;">' +
        '<div style="padding:18px 20px 14px;border-bottom:1px solid rgba(255,255,255,.06);">' +
        '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;">' +
        '<div><div style="font-size:16px;font-weight:600;color:rgba(235,237,245,.95);">添加模型</div>' +
        '<div style="font-size:11px;color:rgba(160,166,186,.5);margin-top:2px;">仅支持 OpenAI 兼容协议 API</div></div>' +
        '<button id="cxai-close-model-manager" style="background:none;border:none;color:rgba(200,204,218,.55);font-size:20px;cursor:pointer;padding:0;width:28px;height:28px;display:flex;align-items:center;justify-content:center;border-radius:50%;transition:all .2s;">×</button></div>' +
        '<div style="display:flex;align-items:center;gap:8px;padding:8px 10px;background:rgba(255,255,255,.03);border-radius:8px;border:1px solid rgba(255,255,255,.06);">' +
        '<input type="checkbox" id="cxai-ai-answer-toggle"' + (aiAnswerEnabled ? ' checked' : '') + ' style="accent-color:#818cf8;width:14px;height:14px;cursor:pointer;">' +
        '<label for="cxai-ai-answer-toggle" style="font-size:12px;color:rgba(220,224,236,.85);cursor:pointer;flex:1;">启用 AI 答题</label>' +
        '<span style="font-size:10px;color:rgba(160,166,186,.45);">关闭后仅使用题库</span>' +
        '</div></div>' +
        '<div style="padding:16px 20px;overflow-y:auto;flex:1;">' +
        '<div style="font-size:12px;color:rgba(175,181,202,.65);margin-bottom:8px;font-weight:500;">模型列表（勾选启用答题，▲▼ 调整重试优先级）</div>' +
        '<div id="cxai-model-list">' + listHtml + '</div>' +

        // 全局模型优先级列表（扁平化，跨 provider）
        '<div style="margin-top:14px;padding-top:12px;border-top:1px solid rgba(255,255,255,.06);">' +
        '<div style="font-size:12px;color:rgba(175,181,202,.65);margin-bottom:8px;font-weight:500;">全局模型优先级（调整答题重试顺序）</div>' +
        '<div id="cxai-global-priority-list">' +
        function () {
            var gpHtml = '';
            // 过滤：只保留 provider 仍存在且模型仍启用的项
            var validEnabled = enabledModels.filter(function (k) {
                var colon = k.indexOf(':');
                if (colon < 1) return false;
                var pid = k.slice(0, colon), mname = k.slice(colon + 1);
                var prov = providers.find(function (p) { return p.id === pid; });
                if (!prov) return false;
                if (!prov.models || prov.models.indexOf(mname) === -1) return false;
                return true;
            });
            var allEnabled = validEnabled.slice().sort(function (a, b) {
                var ia = modelPriority.indexOf(a);
                var ib = modelPriority.indexOf(b);
                if (ia === -1 && ib === -1) return 0;
                if (ia === -1) return 1;
                if (ib === -1) return -1;
                return ia - ib;
            });
            for (var g = 0; g < allEnabled.length; g++) {
                var gKey = allEnabled[g];
                var gColon = gKey.indexOf(':');
                var gProviderId = gKey.slice(0, gColon);
                var gModelName = gKey.slice(gColon + 1);
                var gProvider = providers.find(function (p) { return p.id === gProviderId; });
                if (!gProvider) continue; // provider 已删除，跳过
                var gProviderName = gProvider.name;
                var gIdx = modelPriority.indexOf(gKey);
                var gNum = gIdx === -1 ? (g + 1) : (gIdx + 1);
                gpHtml += '<div style="display:flex;align-items:center;gap:8px;padding:6px 10px;background:rgba(255,255,255,.02);border:1px solid rgba(255,255,255,.05);border-radius:8px;margin-bottom:4px;">';
                gpHtml += '<span style="font-size:11px;color:rgba(160,166,186,.5);width:20px;text-align:center;flex-shrink:0;">' + gNum + '.</span>';
                gpHtml += '<span style="flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;font-size:11px;color:rgba(200,204,218,.8);">' + cxai_escapeHtml(gProviderName) + ' / ' + cxai_escapeHtml(gModelName) + '</span>';
                gpHtml += '<span style="display:flex;gap:2px;flex-shrink:0;">';
                gpHtml += '<button type="button" class="cxai-priority-up" data-raw-key="' + gKey + '" style="background:rgba(255,255,255,.05);border:1px solid rgba(255,255,255,.08);color:rgba(200,204,218,.5);border-radius:3px;padding:1px 5px;font-size:9px;line-height:1;cursor:pointer;display:flex;align-items:center;justify-content:center;">▲</button>';
                gpHtml += '<button type="button" class="cxai-priority-down" data-raw-key="' + gKey + '" style="background:rgba(255,255,255,.05);border:1px solid rgba(255,255,255,.08);color:rgba(200,204,218,.5);border-radius:3px;padding:1px 5px;font-size:9px;line-height:1;cursor:pointer;display:flex;align-items:center;justify-content:center;">▼</button>';
                gpHtml += '</span>';
                gpHtml += '</div>';
            }
            return gpHtml;
        }() +
        '</div>' +

        '<div style="margin-top:12px;padding-top:12px;border-top:1px solid rgba(255,255,255,.06);">' +
        '<div style="font-size:12px;color:rgba(175,181,202,.65);margin-bottom:8px;font-weight:500;">' + (document.getElementById('cxai-edit-provider-id') ? '编辑模型' : '新增模型') + '</div>' +
        '<input type="hidden" id="cxai-edit-provider-id" value="">' +
        '<label style="font-size:11px;color:rgba(170,178,200,.65);display:block;margin-bottom:3px;">显示名称</label>' +
        '<input type="text" id="cxai-model-name" placeholder="例如: 阶跃星辰 / DeepSeek" style="width:100%;padding:8px 10px;font-size:12px;border-radius:8px;border:1px solid rgba(255,255,255,.09);background:rgba(0,0,0,.2);color:rgba(220,224,236,.86);margin-bottom:8px;box-sizing:border-box;">' +
        '<label style="font-size:11px;color:rgba(170,178,200,.65);display:block;margin-bottom:3px;">接口地址</label>' +
        '<input type="text" id="cxai-model-endpoint" placeholder="https://api.example.com/v1/chat/completions" style="width:100%;padding:8px 10px;font-size:12px;border-radius:8px;border:1px solid rgba(255,255,255,.09);background:rgba(0,0,0,.2);color:rgba(220,224,236,.86);margin-bottom:8px;box-sizing:border-box;">' +
        '<label style="font-size:11px;color:rgba(170,178,200,.65);display:block;margin-bottom:3px;">API Key</label>' +
        '<input type="password" id="cxai-model-apikey" placeholder="输入你的 API Key" autocomplete="new-password" style="width:100%;padding:8px 10px;font-size:12px;border-radius:8px;border:1px solid rgba(255,255,255,.09);background:rgba(0,0,0,.2);color:rgba(220,224,236,.86);margin-bottom:8px;box-sizing:border-box;">' +
        '<div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:3px;">' +
        '<label style="font-size:11px;color:rgba(170,178,200,.65);">模型名称（逗号分隔）</label>' +
        '<button type="button" id="cxai-fetch-models-btn" class="cxai-btn cxai-btn-secondary" title="用上面的接口地址和 API Key 拉取可用模型列表" style="padding:2px 8px;font-size:10px;line-height:1.6;border-radius:5px;">获取模型列表</button>' +
        '</div>' +
        '<input type="text" id="cxai-model-names" placeholder="例如: gpt-4o, openai/gpt-4o" style="width:100%;padding:8px 10px;font-size:12px;border-radius:8px;border:1px solid rgba(255,255,255,.09);background:rgba(0,0,0,.2);color:rgba(220,224,236,.86);margin-bottom:6px;box-sizing:border-box;">' +
        '<div id="cxai-model-picker" style="display:none;margin-bottom:10px;"></div>' +
        '<div style="display:flex;gap:8px;">' +
        '<button id="cxai-save-model-btn" class="cxai-btn cxai-btn-primary" title="保存当前配置到本地" style="flex:1;padding:5px 10px;font-size:10px;border-radius:6px;">保存</button>' +
        '<button id="cxai-test-model-btn" class="cxai-btn cxai-btn-secondary" title="发送测试请求，验证接口是否可用" style="flex:1;padding:5px 10px;font-size:10px;border-radius:6px;">检测</button>' +
        '<button id="cxai-cancel-edit-model-btn" class="cxai-btn cxai-btn-secondary" title="放弃编辑，清空表单" style="flex:1;padding:5px 10px;font-size:10px;border-radius:6px;">取消编辑</button>' +
        '</div>' +
        '<div id="cxai-test-result" style="margin-top:10px;font-size:11px;display:none;padding:8px 10px;border-radius:8px;"></div>' +
        '</div></div></div></div>';

    document.body.appendChild(overlay);

    // 关闭按钮
    document.getElementById('cxai-close-model-manager').addEventListener('click', function () {
        overlay.remove();
        // 关闭弹窗后同步刷新外面模型 tab
        cxai_renderModelSelectors();
    });
    overlay.addEventListener('click', function (e) {
        if (e.target === overlay) {
            overlay.remove();
            // 关闭弹窗后同步刷新外面模型 tab
            cxai_renderModelSelectors();
        }
    });

    // AI 答题总开关
    var aiToggle = document.getElementById('cxai-ai-answer-toggle');
    if (aiToggle) {
        aiToggle.addEventListener('change', function () {
            localStorage.setItem('cxaiSetting.aiAnswerEnabled', this.checked ? 'true' : 'false');
            cxai_applyAnswerSwitch('aiAnswerEnabled', this.checked);
            cxai_logger(this.checked ? 'AI 答题已启用' : 'AI 答题已关闭，仅使用题库', this.checked ? 'green' : 'gray');
        });
    }

    // 模型启用 checkbox + 优先级调整
    overlay.querySelectorAll('.cxai-model-enabled-cb').forEach(function (cb) {
        cb.addEventListener('change', function () {
            var pid = this.getAttribute('data-provider');
            var mname = this.getAttribute('data-model');
            cxai_setModelEnabled(pid, mname, this.checked);
            cxai_logger((this.checked ? '启用' : '禁用') + '模型: ' + cxai_formatModelKey(pid + ':' + mname), this.checked ? 'green' : 'gray');
            // 取消勾选时从优先级列表移除
            if (!this.checked) {
                var _pKey = pid + ':' + mname;
                var _pList = cxai_getModelPriority();
                var _pIdx = _pList.indexOf(_pKey);
                if (_pIdx !== -1) {
                    _pList.splice(_pIdx, 1);
                    cxai_setModelPriority(_pList);
                }
            }
            // 刷新模型下拉框和优先级列表
            cxai_renderModelSelectors();
            cxai_refreshCurrentModelDisplay();
            cxai_refreshModelManager();
        });
    });

    // 优先级上移
    overlay.querySelectorAll('.cxai-priority-up').forEach(function (btn) {
        btn.addEventListener('click', function (e) {
            e.stopPropagation();
            var key = this.getAttribute('data-raw-key');
            var priority = cxai_getModelPriority();
            var idx = priority.indexOf(key);
            if (idx === -1) {
                priority.push(key);
                cxai_setModelPriority(priority);
                cxai_refreshModelManager();
                cxai_logger('[优先级] 已添加: ' + cxai_formatModelKey(key), 'info');
                return;
            }
            if (idx > 0) {
                var tmp = priority[idx - 1];
                priority[idx - 1] = priority[idx];
                priority[idx] = tmp;
                cxai_setModelPriority(priority);
                cxai_syncCurrentModelToPriority();
                cxai_refreshCurrentModelDisplay();
                cxai_refreshModelManager();
                cxai_logger('[优先级] 上移: ' + cxai_formatModelKey(key) + ' ↑', 'info');
            } else {
                cxai_logger('[优先级] ' + cxai_formatModelKey(key) + ' 已在最顶端', 'info');
            }
        });
    });

    // 优先级下移
    overlay.querySelectorAll('.cxai-priority-down').forEach(function (btn) {
        btn.addEventListener('click', function (e) {
            e.stopPropagation();
            var key = this.getAttribute('data-raw-key');
            var priority = cxai_getModelPriority();
            var idx = priority.indexOf(key);
            if (idx === -1) {
                priority.push(key);
                cxai_setModelPriority(priority);
                cxai_refreshModelManager();
                cxai_logger('[优先级] 已添加: ' + cxai_formatModelKey(key), 'info');
                return;
            }
            if (idx >= 0 && idx < priority.length - 1) {
                var tmp = priority[idx + 1];
                priority[idx + 1] = priority[idx];
                priority[idx] = tmp;
                cxai_setModelPriority(priority);
                cxai_syncCurrentModelToPriority();
                cxai_refreshCurrentModelDisplay();
                cxai_refreshModelManager();
                cxai_logger('[优先级] 下移: ' + cxai_formatModelKey(key) + ' ↓', 'info');
            } else {
                cxai_logger('[优先级] ' + cxai_formatModelKey(key) + ' 已在最底端', 'info');
            }
        });
    });

    // 编辑按钮
    overlay.querySelectorAll('.cxai-edit-provider').forEach(function (btn) {
        btn.addEventListener('click', function () {
            cxai_editProviderInModal(this.getAttribute('data-id'));
        });
    });

    // 删除按钮
    overlay.querySelectorAll('.cxai-delete-provider').forEach(function (btn) {
        btn.addEventListener('click', function () {
            var pid = this.getAttribute('data-id');
            if (!confirm('确定删除此模型配置吗？')) return;
            var customs = cxai_getCustomProviders();
            customs = customs.filter(function (p) { return p.id !== pid; });
            cxai_saveCustomProviders(customs);
            // 清理 enabledModels 中该 provider 的所有残留项
            var _enabled = cxai_getEnabledModels();
            _enabled = _enabled.filter(function (k) { return k.split(':')[0] !== pid; });
            cxai_setEnabledModels(_enabled);
            // 清理 modelPriority 中该 provider 的所有残留项
            var _prio = cxai_getModelPriority();
            _prio = _prio.filter(function (k) { return k.split(':')[0] !== pid; });
            cxai_setModelPriority(_prio);
            cxai_syncCurrentModelToPriority();
            cxai_refreshModelManager();
            // 刷新下拉 + 实时刷新主界面优先级列表
            cxai_refreshCurrentModelDisplay();
            cxai_renderPriorityList(localStorage.getItem('cxaiSetting.provider') || '', localStorage.getItem('cxaiSetting.model') || '');
        });
    });

    // 保存按钮
    document.getElementById('cxai-save-model-btn').addEventListener('click', function () {
        cxai_saveProviderFromModal();
    });

    // === 检测连接按钮 ===
    document.getElementById('cxai-test-model-btn').addEventListener('click', function () {
        cxai_testModelConnection();
    });

    // === 获取模型列表按钮 ===
    var fetchModelsBtn = document.getElementById('cxai-fetch-models-btn');
    if (fetchModelsBtn) {
        fetchModelsBtn.addEventListener('click', function () {
            cxai_fetchModelList();
        });
    }

    // 取消编辑按钮
    document.getElementById('cxai-cancel-edit-model-btn').addEventListener('click', function () {
        document.getElementById('cxai-edit-provider-id').value = '';
        document.getElementById('cxai-model-name').value = '';
        document.getElementById('cxai-model-endpoint').value = '';
        document.getElementById('cxai-model-apikey').value = '';
        document.getElementById('cxai-model-names').value = '';
        var titleDiv = overlay.querySelector('.cxai-model-manager-title');
        // 简单刷新整个弹窗
        cxai_refreshModelManager();
    });
}

function cxai_refreshModelManager() {
    var overlay = document.getElementById('cxai-model-manager-overlay');
    if (!overlay) return;
    overlay.remove();
    cxai_showModelManager();
    // 同步刷新外面模型 tab 的优先级列表
    cxai_renderModelSelectors();
}

function cxai_editProviderInModal(pid) {
    var customs = cxai_getCustomProviders();
    var cp = null;
    for (var i = 0; i < customs.length; i++) {
        if (customs[i].id === pid) { cp = customs[i]; break; }
    }
    if (!cp) return;
    document.getElementById('cxai-edit-provider-id').value = cp.id;
    document.getElementById('cxai-model-name').value = cp.name || '';
    document.getElementById('cxai-model-endpoint').value = cp.endpoint || '';
    document.getElementById('cxai-model-apikey').value = cp.apiKey || '';
    document.getElementById('cxai-model-names').value = (cp.models || []).join(', ');
    // 滚动到表单
    var formDiv = document.getElementById('cxai-model-names');
    if (formDiv) formDiv.scrollIntoView({ behavior: 'smooth', block: 'center' });
}

function cxai_saveProviderFromModal() {
    var editId = document.getElementById('cxai-edit-provider-id').value;
    var name = document.getElementById('cxai-model-name').value.trim();
    var endpoint = document.getElementById('cxai-model-endpoint').value.trim();
    var apiKey = document.getElementById('cxai-model-apikey').value.trim();
    var modelsStr = document.getElementById('cxai-model-names').value;

    if (!name) {
        alert('请填写显示名称');
        return;
    }
    if (!endpoint) {
        alert('请填写接口地址');
        return;
    }
    var models = modelsStr.split(/[,，;；、\n\r]+/).map(function (s) { return s.trim(); }).filter(function (s) { return s.length > 0; });
    if (models.length === 0) {
        alert('请至少填写一个模型名称');
        return;
    }

    var customs = cxai_getCustomProviders();

    if (editId) {
        for (var i = 0; i < customs.length; i++) {
            if (customs[i].id === editId) {
                customs[i].endpoint = endpoint;
                customs[i].apiKey = apiKey;
                customs[i].models = models;
                if (name) customs[i].name = name;
                break;
            }
        }
    } else {
        customs.push({
            id: cxai_generateId(),
            name: name,
            endpoint: endpoint,
            apiKey: apiKey,
            models: models,
            authType: 'bearer',
            format: 'openai'
        });
    }
    cxai_saveCustomProviders(customs);

    // 如果是新增，自动选中
    if (!editId && customs.length > 0) {
        localStorage.setItem('cxaiSetting.provider', customs[customs.length - 1].id);
    }

    cxai_refreshModelManager();
    cxai_refreshCurrentModelDisplay();
}

function cxai_refreshCurrentModelDisplay() {
    cxai_refreshVisionConsent(document);
    try { if (top.document !== document) cxai_refreshVisionConsent(top.document); } catch (_) {}
    var _cfg = cxaiGetProviderConfig();
    if (_cfg.provider && _cfg.apiKey) {
        $('#cxai-userInfo').html('当前模型: <b>' + cxai_escapeHtml(_cfg.model) + '</b> / ' + cxai_escapeHtml(_cfg.provider.name));
    } else {
        $('#cxai-userInfo').html('请点击「管理模型」添加你的第一个模型');
    }
    // 同步刷新模型 Tab 下拉框和信息
    cxai_renderModelSelectors();
}

// =============== 模型 Tab 下拉选择器 ===============

function cxai_renderModelSelectors() {
    var providerSel = document.getElementById('cxai-provider-select');
    var modelSel = document.getElementById('cxai-model-select');
    var infoCard = document.getElementById('cxai-userInfo-ai');
    if (!providerSel || !modelSel) return;

    var customs = cxai_getCustomProviders();
    var currentProviderKey = localStorage.getItem('cxaiSetting.provider') || '';
    var currentModel = localStorage.getItem('cxaiSetting.model') || '';
    var enabledModels = cxai_getEnabledModels();

    // 自动清理：移除已删除 provider 的残留条目（幽灵模型）
    var validKeys = [];
    customs.forEach(function (p) {
        (p.models || []).forEach(function (m) {
            validKeys.push(p.id + ':' + m);
        });
    });
    // 也加上内置 PROVIDERS
    for (var pk in PROVIDERS) {
        if (PROVIDERS.hasOwnProperty(pk) && PROVIDERS[pk].models) {
            PROVIDERS[pk].models.forEach(function (m) {
                validKeys.push(pk + ':' + m);
            });
        }
    }
    if (validKeys.length > 0) {
        var needSave = false;
        if (enabledModels.some(function(k) { return validKeys.indexOf(k) === -1; })) {
            enabledModels = enabledModels.filter(function(k) { return validKeys.indexOf(k) !== -1; });
            cxai_setEnabledModels(enabledModels);
            needSave = true;
        }
        // 同时清理 modelPriority 中已删除 provider 的残留项
        var _prioNow = cxai_getModelPriority();
        if (_prioNow.some(function(k) { return validKeys.indexOf(k) === -1; })) {
            _prioNow = _prioNow.filter(function(k) { return validKeys.indexOf(k) !== -1; });
            cxai_setModelPriority(_prioNow);
            needSave = true;
        }
        if (needSave) {
            cxai_logger('已自动清理残留模型条目', 'info');
        }
    }

    // 辅助：检查 provider 是否有启用模型
    function providerHasEnabled(cp) {
        if (!cp.models) return false;
        for (var m = 0; m < cp.models.length; m++) {
            if (enabledModels.indexOf(cp.id + ':' + cp.models[m]) !== -1) return true;
        }
        return false;
    }
    // 辅助：获取 provider 的启用模型列表（按 modelPriority 排序）
    function getEnabledModelsOf(cp) {
        if (!cp.models) return [];
        var result = [];
        for (var m = 0; m < cp.models.length; m++) {
            if (enabledModels.indexOf(cp.id + ':' + cp.models[m]) !== -1) {
                result.push(cp.models[m]);
            }
        }
        // 按 modelPriority 排序
        var priority = cxai_getModelPriority();
        if (priority.length > 0) {
            result.sort(function (a, b) {
                var ia = priority.indexOf(cp.id + ':' + a);
                var ib = priority.indexOf(cp.id + ':' + b);
                if (ia === -1 && ib === -1) return 0;
                if (ia === -1) return 1;
                if (ib === -1) return -1;
                return ia - ib;
            });
        }
        return result;
    }

    // 构建 Provider 下拉（只显示有启用模型的 provider）
    var providerHtml = '';
    var filteredCustoms = customs.filter(providerHasEnabled);
    if (filteredCustoms.length === 0) {
        providerHtml = '<option value="">-- 暂无可用模型 --</option>';
    }
    for (var i = 0; i < filteredCustoms.length; i++) {
        var cp = filteredCustoms[i];
        var sel = (cp.id === currentProviderKey) ? ' selected' : '';
        providerHtml += '<option value="' + cxai_escapeHtml(cp.id) + '"' + sel + '>' + cxai_escapeHtml(cp.name) + '</option>';
    }
    providerSel.innerHTML = providerHtml;

    // 查找当前选中的 provider（优先从过滤后的列表找）
    var selectedProvider = null;
    for (var j = 0; j < filteredCustoms.length; j++) {
        if (filteredCustoms[j].id === currentProviderKey) { selectedProvider = filteredCustoms[j]; break; }
    }
    // 如果当前选中 provider 不在过滤列表中，选第一个
    if (!selectedProvider && filteredCustoms.length > 0) {
        selectedProvider = filteredCustoms[0];
        localStorage.setItem('cxaiSetting.provider', selectedProvider.id);
        currentProviderKey = selectedProvider.id;
    }

    // 构建模型下拉（只显示启用的模型）
    var modelHtml = '';
    var enabledList = selectedProvider ? getEnabledModelsOf(selectedProvider) : [];
    if (!selectedProvider || enabledList.length === 0) {
        modelHtml = '<option value="">-- 请选择接口 --</option>';
    } else {
        for (var k = 0; k < enabledList.length; k++) {
            var m = enabledList[k];
            var mSel = (m === currentModel) ? ' selected' : '';
            modelHtml += '<option value="' + cxai_escapeHtml(m) + '"' + mSel + '>' + cxai_escapeHtml(m) + '</option>';
        }
        // 如果当前 model 不在启用列表里，选中第一个启用模型
        if (currentModel && enabledList.indexOf(currentModel) === -1) {
            modelSel.value = enabledList[0];
            localStorage.setItem('cxaiSetting.model', enabledList[0]);
        }
    }
    modelSel.innerHTML = modelHtml;

    // 更新信息卡片（模型 tab）
    var _cfg = cxaiGetProviderConfig();
    if (infoCard) {
        if (_cfg.provider && _cfg.apiKey) {
            infoCard.innerHTML = '当前模型: <b>' + cxai_escapeHtml(_cfg.model) + '</b> / ' + cxai_escapeHtml(_cfg.provider.name);
        } else {
            infoCard.innerHTML = '请点击「管理模型」添加模型，或配置题库';
        }
    }
    // 同步更新设置 tab 的信息卡片，避免设置 tab 模型信息滞后
    var settingsInfoCard = document.getElementById('cxai-userInfo');
    if (settingsInfoCard) {
        if (_cfg.provider && _cfg.apiKey) {
            settingsInfoCard.innerHTML = '当前模型: <b>' + cxai_escapeHtml(_cfg.model) + '</b> / ' + cxai_escapeHtml(_cfg.provider.name);
        } else {
            settingsInfoCard.innerHTML = '请点击「管理模型」添加你的第一个模型';
        }
    }

    // === 事件：切换 Provider ===
    providerSel.onchange = function () {
        var newKey = providerSel.value;
        if (!newKey) return;
        localStorage.setItem('cxaiSetting.provider', newKey);

        // 查找新 provider 的启用模型列表，自动选中第一个
        var newProvider = null;
        for (var n = 0; n < filteredCustoms.length; n++) {
            if (filteredCustoms[n].id === newKey) { newProvider = filteredCustoms[n]; break; }
        }
        if (newProvider) {
            var newEnabled = getEnabledModelsOf(newProvider);
            if (newEnabled.length > 0) {
                localStorage.setItem('cxaiSetting.model', newEnabled[0]);
            }
        }
        cxai_renderModelSelectors();
    };

    // === 事件：切换模型 ===
    modelSel.onchange = function () {
        var newModel = modelSel.value;
        if (!newModel) return;
        localStorage.setItem('cxaiSetting.model', newModel);
        cxai_renderModelSelectors();
    };

    // === 渲染模型重试优先级列表 ===
    cxai_renderPriorityList(currentProviderKey, currentModel);
    cxai_refreshVisionConsent(document);
}

// 独立渲染主界面模型优先级列表（#1/#2），自动跳过已删除 provider 的残留项
function cxai_renderPriorityList(currentProviderKey, currentModel) {
    var priorityListEl = document.getElementById('cxai-model-priority-list');
    if (!priorityListEl) return;
    var priority = cxai_getModelPriority();
    var allCustoms = cxai_getCustomProviders();
    var providerMap = {};
    for (var pi = 0; pi < allCustoms.length; pi++) {
        providerMap[allCustoms[pi].id] = allCustoms[pi];
    }

    var priorityHtml = '';
    if (priority.length === 0) {
        priorityHtml = '<div style="font-size:10px;color:rgba(160,166,186,.4);padding:6px 8px;text-align:center;">未设置优先级，AI 答题失败后不会自动切换模型</div>';
    } else {
        var shown = 0;
        for (var pj = 0; pj < priority.length; pj++) {
            var prioKey = priority[pj];
            var colon = prioKey.indexOf(':');
            if (colon < 1) continue;
            var pId = prioKey.slice(0, colon), mName = prioKey.slice(colon + 1);
            if (!cxai_isModelEnabled(pId, mName)) continue;
            // 跳过已删除 provider 的残留项（providerMap 中不存在）
            if (!providerMap[pId]) continue;
            var pName = providerMap[pId].name;
            var isCurrent = (pId === currentProviderKey && mName === currentModel);
            shown++;
            priorityHtml += '<div style="display:flex;align-items:center;gap:6px;padding:4px 8px;margin-bottom:3px;background:' + (isCurrent ? 'rgba(129,140,248,.1)' : 'rgba(255,255,255,.02)') + ';border-radius:6px;border:1px solid ' + (isCurrent ? 'rgba(129,140,248,.2)' : 'rgba(255,255,255,.04)') + ';">';
            priorityHtml += '<span style="font-size:10px;color:rgba(160,166,186,.4);min-width:16px;">#' + shown + '</span>';
            priorityHtml += '<span style="flex:1;font-size:11px;color:rgba(220,224,236,.8);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;" title="' + cxai_escapeHtml(pName) + ' / ' + cxai_escapeHtml(mName) + '">' + cxai_escapeHtml(pName) + ' / ' + cxai_escapeHtml(mName) + '</span>';
            if (isCurrent) {
                priorityHtml += '<span style="font-size:9px;color:#818cf8;padding:1px 4px;background:rgba(129,140,248,.15);border-radius:3px;">当前</span>';
            }
            priorityHtml += '</div>';
        }
        if (shown === 0) {
            priorityHtml = '<div style="font-size:10px;color:rgba(160,166,186,.4);padding:6px 8px;text-align:center;">未设置优先级，AI 答题失败后不会自动切换模型</div>';
        }
    }
    priorityListEl.innerHTML = priorityHtml;
}

// =============== 模型连接检测 ===============

function cxai_testModelConnection() {
    var resultDiv = document.getElementById('cxai-test-result');
    var testBtn = document.getElementById('cxai-test-model-btn');

    // 读取表单数据
    var endpoint = document.getElementById('cxai-model-endpoint').value.trim();
    var apiKey = document.getElementById('cxai-model-apikey').value.trim();
    var modelsStr = document.getElementById('cxai-model-names').value;
    // 支持英文逗号、中文逗号、顿号、分号、换行等多种分隔符
    var models = modelsStr.split(/[,，;；、\n\r]+/).map(function (s) { return s.trim(); }).filter(function (s) { return s.length > 0; });

    // 校验
    if (!endpoint) {
        resultDiv.style.display = 'block';
        resultDiv.style.background = 'rgba(248,113,113,.12)';
        resultDiv.style.border = '1px solid rgba(248,113,113,.25)';
        resultDiv.style.color = '#f87171';
        resultDiv.textContent = '请填写接口地址';
        return;
    }
    if (!apiKey) {
        resultDiv.style.display = 'block';
        resultDiv.style.background = 'rgba(248,113,113,.12)';
        resultDiv.style.border = '1px solid rgba(248,113,113,.25)';
        resultDiv.style.color = '#f87171';
        resultDiv.textContent = '请填写 API Key';
        return;
    }
    if (models.length === 0) {
        resultDiv.style.display = 'block';
        resultDiv.style.background = 'rgba(248,113,113,.12)';
        resultDiv.style.border = '1px solid rgba(248,113,113,.25)';
        resultDiv.style.color = '#f87171';
        resultDiv.textContent = '请至少填写一个模型名称';
        return;
    }

    var testUrl = cxaiNormalizeEndpoint(endpoint);

    // 初始化结果容器
    resultDiv.style.display = 'block';
    resultDiv.style.background = 'rgba(59,130,246,.08)';
    resultDiv.style.border = '1px solid rgba(59,130,246,.2)';
    resultDiv.style.color = '#93c5fd';
    resultDiv.style.padding = '8px 10px';
    resultDiv.style.borderRadius = '6px';
    resultDiv.style.fontSize = '12px';
    resultDiv.style.lineHeight = '1.6';
    resultDiv.innerHTML = '<div style="margin-bottom:6px;font-weight:500;">正在检测 ' + models.length + ' 个模型…</div>' +
        models.map(function (m) {
            return '<div style="display:flex;align-items:center;gap:6px;" data-test-model="' + cxai_escapeHtml(m) + '">' +
                '<span style="display:inline-block;width:12px;height:12px;border:2px solid rgba(96,165,250,.3);border-top-color:#60a5fa;border-radius:50%;animation:cxai-spin .6s linear infinite;"></span>' +
                '<span>' + cxai_escapeHtml(m) + '</span>' +
                '</div>';
        }).join('');
    testBtn.disabled = true;
    testBtn.style.opacity = '0.5';

    var completed = 0;
    var passCount = 0;
    var failCount = 0;

    function updateResult() {
        if (completed < models.length) return;
        testBtn.disabled = false;
        testBtn.style.opacity = '';
        if (passCount === models.length) {
            resultDiv.style.background = 'rgba(16,185,129,.12)';
            resultDiv.style.border = '1px solid rgba(16,185,129,.25)';
            resultDiv.style.color = '#34d399';
        } else if (passCount > 0) {
            resultDiv.style.background = 'rgba(251,191,36,.12)';
            resultDiv.style.border = '1px solid rgba(251,191,36,.25)';
            resultDiv.style.color = '#fbbf24';
        } else {
            resultDiv.style.background = 'rgba(248,113,113,.12)';
            resultDiv.style.border = '1px solid rgba(248,113,113,.25)';
            resultDiv.style.color = '#f87171';
        }
        var summary = '<div style="font-weight:500;margin-bottom:6px;">' +
            '✓ ' + passCount + ' 个可用' + (failCount > 0 ? '，✗ ' + failCount + ' 个不可用' : '') +
            '</div>';
        // 保留各模型结果，但把 summary 加到顶部
        var rows = Array.prototype.slice.call(resultDiv.querySelectorAll('div[data-test-model]'));
        resultDiv.innerHTML = summary + rows.map(function (row) { return row.outerHTML; }).join('');
    }

    function setModelResult(modelName, status, text) {
        var row = resultDiv.querySelector('div[data-test-model="' + cxai_escapeHtml(modelName) + '"]');
        if (!row) return;
        var icon = '';
        if (status === 'ok') icon = '<span style="color:#34d399;font-weight:700;">✓</span>';
        else if (status === 'warn') icon = '<span style="color:#fbbf24;font-weight:700;">⚠</span>';
        else icon = '<span style="color:#f87171;font-weight:700;">✗</span>';
        row.innerHTML = icon + '<span>' + cxai_escapeHtml(modelName) + '</span>' +
            '<span style="margin-left:auto;font-size:11px;opacity:.85;">' + cxai_escapeHtml(text) + '</span>';
        if (status === 'ok') passCount++;
        else if (status === 'warn') passCount++; // 限流仍算接口可通
        else failCount++;
        completed++;
        updateResult();
    }

    models.forEach(function (testModel) {
        GM_xmlhttpRequest({
            method: 'POST',
            url: testUrl,
            headers: {
                'Content-Type': 'application/json',
                'Authorization': 'Bearer ' + apiKey
            },
            data: JSON.stringify({
                model: testModel,
                messages: [{ role: 'user', content: 'hi' }],
                max_tokens: 5,
                temperature: 0
            }),
            timeout: 15000,
            onload: function (xhr) {
                if (xhr.status === 200) {
                    try {
                        var raw = JSON.parse(xhr.responseText);
                        if (raw.choices && raw.choices[0] && raw.choices[0].message) {
                            setModelResult(testModel, 'ok', '连接成功');
                        } else if (raw.error) {
                            var errMsg = (raw.error.message || raw.error.msg || JSON.stringify(raw.error)).slice(0, 80);
                            setModelResult(testModel, 'err', errMsg);
                        } else {
                            setModelResult(testModel, 'err', '响应格式不符');
                        }
                    } catch (e) {
                        setModelResult(testModel, 'err', '解析失败');
                    }
                } else if (xhr.status === 401) {
                    setModelResult(testModel, 'err', 'API Key 无效');
                } else if (xhr.status === 403) {
                    setModelResult(testModel, 'err', '访问被拒绝');
                } else if (xhr.status === 429) {
                    setModelResult(testModel, 'warn', '请求过于频繁');
                } else {
                    try {
                        var errObj = JSON.parse(xhr.responseText);
                        var errText = ((errObj.error && (errObj.error.message || errObj.error.msg)) || ('HTTP ' + xhr.status)).slice(0, 80);
                        setModelResult(testModel, 'err', errText);
                    } catch (e) {
                        setModelResult(testModel, 'err', 'HTTP ' + xhr.status);
                    }
                }
            },
            onerror: function () {
                setModelResult(testModel, 'err', '网络连接失败');
            },
            ontimeout: function () {
                setModelResult(testModel, 'err', '连接超时');
            }
        });
    });
}

// =============== 获取模型列表（/v1/models） ===============

// 由 chat/completions 地址推导 /models 地址
function cxaiNormalizeModelsEndpoint(ep) {
    if (!ep) return '';
    var url = String(ep).trim().replace(/\/+$/, '');
    if (!url) return '';
    if (/\/models$/i.test(url)) return url;
    url = url.replace(/\/(chat\/)?completions$/i, '');
    if (/\/models$/i.test(url)) return url;
    if (/\/v1$/i.test(url)) return url + '/models';
    return url + '/v1/models';
}

// 兼容 OpenAI / 中转站多种 /models 响应格式，返回去重排序后的模型 id 列表
function cxai_parseModelList(raw) {
    var ids = [];
    function push(v) {
        if (v == null) return;
        if (typeof v === 'string') { var s = v.trim(); if (s) ids.push(s); return; }
        if (typeof v === 'object') {
            var id = v.id || v.name || v.model || v.slug;
            if (id) ids.push(String(id).trim());
        }
    }
    if (!raw) return ids;
    var arr = null;
    if (Array.isArray(raw)) arr = raw;
    else if (Array.isArray(raw.data)) arr = raw.data;
    else if (Array.isArray(raw.models)) arr = raw.models;
    else if (raw.data && Array.isArray(raw.data.models)) arr = raw.data.models;
    if (arr) for (var i = 0; i < arr.length; i++) push(arr[i]);
    var seen = {}, out = [];
    for (var j = 0; j < ids.length; j++) {
        if (!ids[j] || seen[ids[j]]) continue;
        seen[ids[j]] = 1;
        out.push(ids[j]);
    }
    out.sort();
    return out;
}

var CXAI_CHIP_BASE = 'font-size:10px;padding:3px 8px;border-radius:12px;cursor:pointer;max-width:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;';
var CXAI_CHIP_ON = 'background:rgba(94,234,212,.18);border:1px solid rgba(94,234,212,.45);color:#5eead4;';
var CXAI_CHIP_OFF = 'background:rgba(255,255,255,.04);border:1px solid rgba(255,255,255,.1);color:rgba(200,204,218,.8);';

function cxai_applyChipState(el, on) {
    el.setAttribute('data-on', on ? '1' : '0');
    el.setAttribute('style', CXAI_CHIP_BASE + (on ? CXAI_CHIP_ON : CXAI_CHIP_OFF));
}

// 把已勾选的模型同步回「模型名称」输入框
function cxai_syncPickedModels() {
    var picker = document.getElementById('cxai-model-picker');
    var input = document.getElementById('cxai-model-names');
    if (!picker || !input) return;
    var chips = picker.querySelectorAll('.cxai-model-chip');
    var picked = [];
    for (var i = 0; i < chips.length; i++) {
        if (chips[i].getAttribute('data-on') === '1') picked.push(chips[i].getAttribute('data-model'));
    }
    input.value = picked.join(', ');
    var cnt = picker.querySelector('.cxai-picker-count');
    if (cnt) cnt.textContent = '共 ' + chips.length + ' 个模型，已选 ' + picked.length + ' 个';
}

function cxai_renderModelPicker(models) {
    var picker = document.getElementById('cxai-model-picker');
    var input = document.getElementById('cxai-model-names');
    if (!picker || !input) return;
    var picked = {};
    input.value.split(/[,，;；、\n\r]+/).forEach(function (s) { var t = s.trim(); if (t) picked[t] = 1; });

    var btnStyle = 'background:rgba(255,255,255,.05);border:1px solid rgba(255,255,255,.1);color:rgba(200,204,218,.8);border-radius:5px;padding:2px 8px;font-size:10px;cursor:pointer;';
    var html = '<div style="border:1px solid rgba(255,255,255,.09);border-radius:8px;background:rgba(0,0,0,.15);padding:8px 10px;">';
    html += '<div style="display:flex;align-items:center;gap:6px;margin-bottom:6px;">';
    html += '<span class="cxai-picker-count" style="font-size:10px;color:rgba(170,178,200,.7);flex:1;"></span>';
    html += '<button type="button" class="cxai-picker-all" style="' + btnStyle + '">全选</button>';
    html += '<button type="button" class="cxai-picker-none" style="' + btnStyle + '">清空</button>';
    html += '<button type="button" class="cxai-picker-close" style="' + btnStyle + '">收起</button>';
    html += '</div>';
    html += '<div style="max-height:170px;overflow-y:auto;display:flex;flex-wrap:wrap;gap:5px;">';
    for (var i = 0; i < models.length; i++) {
        var m = models[i];
        html += '<button type="button" class="cxai-model-chip" data-model="' + cxai_escapeHtml(m) + '" data-on="' + (picked[m] ? '1' : '0') + '" style="' + CXAI_CHIP_BASE + (picked[m] ? CXAI_CHIP_ON : CXAI_CHIP_OFF) + '">' + cxai_escapeHtml(m) + '</button>';
    }
    html += '</div></div>';
    picker.innerHTML = html;
    picker.style.display = 'block';

    var chips = picker.querySelectorAll('.cxai-model-chip');
    for (var k = 0; k < chips.length; k++) {
        chips[k].addEventListener('click', function () {
            cxai_applyChipState(this, this.getAttribute('data-on') !== '1');
            cxai_syncPickedModels();
        });
    }
    picker.querySelector('.cxai-picker-all').addEventListener('click', function () {
        var c = picker.querySelectorAll('.cxai-model-chip');
        for (var x = 0; x < c.length; x++) cxai_applyChipState(c[x], true);
        cxai_syncPickedModels();
    });
    picker.querySelector('.cxai-picker-none').addEventListener('click', function () {
        var c = picker.querySelectorAll('.cxai-model-chip');
        for (var x = 0; x < c.length; x++) cxai_applyChipState(c[x], false);
        cxai_syncPickedModels();
    });
    picker.querySelector('.cxai-picker-close').addEventListener('click', function () {
        picker.style.display = 'none';
    });
    cxai_syncPickedModels();
}

function cxai_fetchModelList() {
    var resultDiv = document.getElementById('cxai-test-result');
    var btn = document.getElementById('cxai-fetch-models-btn');
    var epEl = document.getElementById('cxai-model-endpoint');
    var keyEl = document.getElementById('cxai-model-apikey');
    var endpoint = epEl ? epEl.value.trim() : '';
    var apiKey = keyEl ? keyEl.value.trim() : '';

    function showMsg(kind, text) {
        if (!resultDiv) return;
        resultDiv.style.display = 'block';
        resultDiv.style.padding = '8px 10px';
        resultDiv.style.borderRadius = '6px';
        resultDiv.style.fontSize = '12px';
        resultDiv.style.lineHeight = '1.6';
        if (kind === 'ok') {
            resultDiv.style.background = 'rgba(16,185,129,.12)';
            resultDiv.style.border = '1px solid rgba(16,185,129,.25)';
            resultDiv.style.color = '#34d399';
        } else if (kind === 'info') {
            resultDiv.style.background = 'rgba(59,130,246,.08)';
            resultDiv.style.border = '1px solid rgba(59,130,246,.2)';
            resultDiv.style.color = '#93c5fd';
        } else {
            resultDiv.style.background = 'rgba(248,113,113,.12)';
            resultDiv.style.border = '1px solid rgba(248,113,113,.25)';
            resultDiv.style.color = '#f87171';
        }
        resultDiv.textContent = text;
    }

    if (!endpoint) return showMsg('err', '请先填写接口地址');
    if (!apiKey) return showMsg('err', '请先填写 API Key');

    var url = cxaiNormalizeModelsEndpoint(endpoint);
    if (btn) { btn.disabled = true; btn.style.opacity = '.5'; btn.textContent = '获取中…'; }
    showMsg('info', '正在从 ' + url + ' 获取模型列表…');

    function done() {
        if (btn) { btn.disabled = false; btn.style.opacity = ''; btn.textContent = '获取模型列表'; }
    }

    GM_xmlhttpRequest({
        method: 'GET',
        url: url,
        headers: { 'Authorization': 'Bearer ' + apiKey },
        timeout: 15000,
        onload: function (xhr) {
            done();
            if (xhr.status === 401) return showMsg('err', 'API Key 无效（401）');
            if (xhr.status === 403) return showMsg('err', '访问被拒绝（403）');
            if (xhr.status === 404) return showMsg('err', '接口不存在（404）：' + url);
            if (xhr.status < 200 || xhr.status >= 300) return showMsg('err', '请求失败 HTTP ' + xhr.status);
            var raw = null;
            try { raw = JSON.parse(xhr.responseText); } catch (e) { return showMsg('err', '响应不是合法 JSON'); }
            var models = cxai_parseModelList(raw);
            if (models.length === 0) return showMsg('err', '接口通了但没解析出模型列表，该中转站可能不支持 /models');
            cxai_renderModelPicker(models);
            showMsg('ok', '获取到 ' + models.length + ' 个模型，点击标签选择，会自动填入上方输入框');
        },
        onerror: function () { done(); showMsg('err', '网络错误，请检查接口地址'); },
        ontimeout: function () { done(); showMsg('err', '请求超时'); }
    });
}


var _cxaiQuestionLogEntries = new WeakSet();
function cxai_logQuestion(value) {
    var entry = { text: String(value == null ? '' : value) };
    if (!_cxaiQuestionLogEntries) _cxaiQuestionLogEntries = new WeakSet();
    _cxaiQuestionLogEntries.add(entry);
    return entry;
}

function cxai_appendLogContent(target, value, doc) {
    if (!value || typeof value !== 'object' || !_cxaiQuestionLogEntries || !_cxaiQuestionLogEntries.has(value)) {
        target.textContent = String(value == null ? '' : value);
        return;
    }
    var source = value.text;
    var pattern = /<img\b(?:[^>"']|"[^"]*"|'[^']*')*>/gi;
    var cursor = 0, match;
    while ((match = pattern.exec(source)) !== null) {
        target.appendChild(doc.createTextNode(source.slice(cursor, match.index)));
        var attr = match[0].match(/\bsrc\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>"']+))/i);
        var src = attr ? (attr[1] || attr[2] || attr[3] || '') : '';
        var allowed = false;
        try {
            if (/^data:image\/(?:png|jpe?g|gif|webp);base64,/i.test(src)) allowed = src.length < 4 * 1024 * 1024;
            else {
                var url = new URL(src, doc.baseURI || window.location.href);
                allowed = Boolean(src) && (url.protocol === 'https:' || url.protocol === 'http:');
                if (allowed) src = url.href;
            }
        } catch (_) {}
        if (allowed) {
            var image = doc.createElement('img');
            image.src = src;
            image.alt = '题目图片';
            image.style.maxWidth = '100%';
            image.referrerPolicy = 'no-referrer';
            target.appendChild(image);
        } else target.appendChild(doc.createTextNode('[图片地址不可用]'));
        cursor = pattern.lastIndex;
    }
    target.appendChild(doc.createTextNode(source.slice(cursor)));
}

function cxai_logger(str, color) {
    var _time = new Date().toLocaleTimeString();
    var c = _cxaiLogColorMap[color] || color || '#334155';
    var colorClass = '';
    if (color === 'success' || c === '#34c759') colorClass = 'success';
    else if (color === 'warn' || c === '#ff9500') colorClass = 'warn';
    else if (color === 'error' || c === '#ff3b30') colorClass = 'error';
    else if (color === 'info' || c === '#5ac8fa') colorClass = 'info';
    var _doc;
    try { _doc = top.document; } catch (_) { _doc = document; }
    var lineEl = null;
    try {
        var logPanel = _doc.getElementById('cxai-log-panel');
        if (logPanel) {
            lineEl = _doc.createElement('div');
            lineEl.className = 'cxai-log-line';
            var timeEl = _doc.createElement('span');
            timeEl.className = 'cxai-log-time';
            timeEl.textContent = _time;
            var messageEl = _doc.createElement('span');
            messageEl.className = 'cxai-log-msg ' + colorClass;
            messageEl.style.color = c;
            cxai_appendLogContent(messageEl, str, _doc);
            lineEl.appendChild(timeEl);
            lineEl.appendChild(messageEl);
            logPanel.appendChild(lineEl);
            while (logPanel.children.length > 50) logPanel.removeChild(logPanel.firstChild);
            logPanel.scrollTop = logPanel.scrollHeight;
        }
    } catch (_) {}
    return lineEl;
}


function cxai_updateLogEntry($p, str, color) {
    if (!$p) return
    var c = _cxaiLogColorMap[color] || color || '#334155'
    // 支持 DOM 元素或 jQuery 对象
    var el = typeof $p === 'object' && $p.nodeType === 1 ? $p : ($p && $p[0]);
    if (!el) return
    // ★ 用原生 DOM querySelector，避免 jQuery 跨 document 上下文错配
    var msgEl = el.querySelector ? el.querySelector('.cxai-log-msg') : null;
    if (!msgEl) {
        try { msgEl = top.$(el).find('.cxai-log-msg')[0]; } catch (_) { console.warn("[AI智脑Pro] 异常:", _.message); }
    }
    if (msgEl) {
        msgEl.style.color = c;
        msgEl.innerHTML = '<span class="cxai-log-msg">' + cxai_escapeHtml(str) + '</span>';
        // 刷新为真实完成时间，并把该行移到日志面板底部：阅读顺序与时间顺序一致
        // 仅当父容器确实是日志面板时才移动，防止把行搬进其他容器把页面撑爆
        try {
            var timeEl = el.querySelector('.cxai-log-time');
            if (timeEl) timeEl.textContent = new Date().toLocaleTimeString();
            var _panel = el.parentNode;
            if (_panel && _panel.id === 'cxai-log-panel' && _panel.appendChild) {
                _panel.appendChild(el);
                _panel.scrollTop = _panel.scrollHeight;
            }
        } catch (_) { /* empty */ }
    }
}


// ── 日志更新 ──
// 原地更新一条已存在的日志(由 cxai_logger 返回的 jQuery <p> 元素)。
// 用于把 "AI 思考中..." 占位行原地替换为答案/错误提示, 避免反复出现/消失。


// ═══════════════════════════════════════════════════════════════════════════════
//  § 10. 章节导航 & 任务调度
//  章节跳转、任务队列、子页面检测、课程列表刷新
// ═══════════════════════════════════════════════════════════════════════════════

function cxai_checkBrowser() {
    var userAgent = navigator.userAgent
    if (userAgent.indexOf('Chrome') == -1 || GM_info.scriptHandler != 'ScriptCat') {
        // 非推荐环境，但不弹出警告
        // Swal.fire('您使用的不是推荐运行环境(edge、谷歌浏览器+ScriptCat)，脚本运行可能会发生问题.')
    }
}


function cxai_parseUrlParams() {
    let query = window.location.search.substring(1);
    let vars = query.split("&");
    let _p = {}
    for (let i = 0; i < vars.length; i++) {
        let pair = vars[i].split("=");
        _p[pair[0]] = pair[1]
    }
    return _p
}


function cxai_getStr(str, start, end) {
    let res = str.match(new RegExp(`${start}(.*?)${end}`))
    return res ? res[1] : null
}


function cxai_getTaskParams(doc) {
    try {
        var scripts = (doc || _d).scripts;
        for (var i = 0; i < scripts.length; i++) {
            var code = scripts[i].textContent || scripts[i].innerHTML || '';
            if (!/\bmArg\s*=\s*["']{2}\s*;/.test(code) || code.indexOf('==UserScript==') !== -1) continue;
            var match = code.match(/\btry\s*\{\s*mArg\s*=\s*([\s\S]*?);\s*\}\s*catch\b/);
            if (match) return match[1].trim();
        }
    } catch (_) {}
    return null;
}


function cxai_getCk(name) {
    return document.cookie.match(`[;\\s+]?${name}=([^;]*)`)?.pop();
}


// 在课程主页自动点击第一个未完成的章节，帮用户开始任务
function cxai_clickFirstUnfinishedChapter() {
    try {
        // 学习通新版章节列表常见选择器
        var selectors = [
            // 章节列表中的 li / div 行，未完成状态常见 class
            '#coursetree .ncells .not-finished',
            '#coursetree .ncells .orange',
            '#coursetree .ncells .unfinished',
            '#coursetree .cells .not-finished',
            '.timelineMod .not-finished',
            '.chapter-item:not(.finished)',
            '.chapterList .not-finished',
            // 兜底：任意带未完成图标的元素
            '[class*="unfinish"]',
            '[class*="not-finish"]'
        ];
        for (var s = 0; s < selectors.length; s++) {
            var els = document.querySelectorAll(selectors[s]);
            for (var i = 0; i < els.length; i++) {
                var el = els[i];
                // 向上查找可点击的章节容器
                var clickable = el.closest ? el.closest('li, .ncells, .cells, .chapter-item, .chapterList > div, a') : el;
                if (clickable) {
                    clickable.click();
                    return true;
                }
            }
        }
    } catch (_) { console.warn("[AI智脑Pro] 异常:", _.message); }
    return false;
}


var _cxaiStudyNavigationTimer = _cxaiStudyNavigationTimer || null;
var _cxaiStudyNavigationRequest = _cxaiStudyNavigationRequest || null;
var _cxaiStudyChapterConfirmation = _cxaiStudyChapterConfirmation || null;
var _cxaiChapterDraftLeave = null;
function cxai_studyChapterKey(route) {
    if (!route) return '';
    try {
        var page = new URL(route.topHref), values = {};
        [route.cardsHref, route.topHref].forEach(function (href) {
            if (!href) return;
            new URL(href, page).searchParams.forEach(function (value, key) {
                key = key.toLowerCase();
                if (!values[key]) values[key] = value;
            });
        });
        var chapter = values.knowledgeid || values.chapterid;
        if (!values.courseid || !values.clazzid || !chapter) return '';
        return JSON.stringify([page.origin, page.pathname, values.courseid, values.clazzid, chapter, values.cpi || '']);
    } catch (_) { return ''; }
}
function cxai_recordChapterDraft(route, task) {
    _cxaiChapterDraftLeave = { route: route,
        inventory: typeof _cxaiCardsQueueInventory === 'undefined' ? null : _cxaiCardsQueueInventory };
    var key = cxai_studyChapterKey(route), root = route && route.topDoc && route.topDoc.documentElement;
    var ids = cxai_taskIdentityValues(task);
    if (!key || !ids.length || !root || typeof root.setAttribute !== 'function') return;
    try { root.setAttribute('data-cxai-draft-chapter', JSON.stringify({ key: key, tasks: ids })); } catch (_) {}
}
function cxai_hasSavedChapterDraft(route) {
    var key = cxai_studyChapterKey(route), root = route && route.topDoc && route.topDoc.documentElement;
    if (!key || !root || typeof root.getAttribute !== 'function') return false;
    try {
        var saved = JSON.parse(root.getAttribute('data-cxai-draft-chapter'));
        return !!saved && saved.key === key && Array.isArray(saved.tasks) && saved.tasks.length > 0 &&
            saved.tasks.every(function (id) { return typeof id === 'string' && id.length > 0; });
    } catch (_) { return false; }
}
function cxai_clearChapterDraftLeave() {
    _cxaiChapterDraftLeave = null;
    try {
        var root = top.document.documentElement;
        if (root && typeof root.removeAttribute === 'function') root.removeAttribute('data-cxai-draft-chapter');
    } catch (_) {}
}
function cxai_isStudyNavigationEnabled() {
    return typeof localStorage === 'undefined' || localStorage.getItem('cxaiSetting.courseAutoNavigate') !== 'false';
}
function cxai_stopStudyNavigation() {
    if (_cxaiStudyChapterConfirmation) _cxaiStudyChapterConfirmation.cancel();
    if (_cxaiStudyNavigationTimer != null) clearTimeout(_cxaiStudyNavigationTimer);
    _cxaiStudyNavigationTimer = null;
    var pending = _cxaiStudyNavigationRequest;
    _cxaiStudyNavigationRequest = null;
    if (pending && typeof pending.cancel === 'function') pending.cancel();
}

function cxai_resumeStudyNavigation() {
    if (!cxai_isStudyNavigationEnabled() || cxai_isPaused() || cxai_getActiveTaskScope() ||
        !cxai_mlist || cxai_mlist.length || !_cxaiCardsQueueRoute || _cxaiCardsQueueInventory == null) return;
    var route = cxai_captureStudyRoute();
    if (route.cards !== document) return;
    var proof = { kind: 'queue', inventory: _cxaiCardsQueueInventory };
    if (cxai_chapterCanNavigate(route, proof)) cxai_toNext(route, proof);
}

function cxai_canUseStudyControl(node) {
    if (!node || node.isConnected === false || typeof node.click !== 'function' || node.hidden || node.disabled ||
        (node.getClientRects && !node.getClientRects().length)) return false;
    if (node.closest && node.closest('[hidden], [inert], [aria-hidden="true"], [aria-disabled="true"], [disabled], .disabled, .is-disabled')) return false;
    var win = node.ownerDocument && node.ownerDocument.defaultView;
    if (!win || typeof win.getComputedStyle !== 'function') return true;
    var style = win.getComputedStyle(node);
    return style.display !== 'none' && !/^(hidden|collapse)$/.test(style.visibility) && style.pointerEvents !== 'none';
}

function cxai_findStudyPageNavigation(route) {
    var docs = [route.topDoc, route.cards].filter(function (doc, index, all) {
        return doc && all.indexOf(doc) === index;
    });
    var selectors = ['#prev_tab > li', '.prev_ul > li', '#prevTabBox > li'];
    var hasTabs = false;
    for (var d = 0; d < docs.length; d++) {
        for (var i = 0; i < selectors.length; i++) {
            var tabs = Array.from(docs[d].querySelectorAll(selectors[i]));
            if (tabs.length) hasTabs = true;
            var activeTabs = tabs.filter(function (node) {
                return (node.classList.contains('active') || node.getAttribute('aria-selected') === 'true' ||
                    node.getAttribute('aria-current') === 'page') && (!node.getClientRects || node.getClientRects().length > 0);
            });
            if (activeTabs.length !== 1) continue;
            var active = activeTabs[0], activeIndex = tabs.indexOf(active), next = tabs[activeIndex + 1];
            var target = null;
            if (cxai_canUseStudyControl(next)) {
                if (typeof next.onclick === 'function' || next.hasAttribute('onclick') ||
                    /^(?:tab|option|button)$/.test(next.getAttribute('role') || '')) {
                    target = next;
                } else {
                    var children = Array.from(next.querySelectorAll('a, button, [role="tab"], [role="button"]'))
                        .filter(cxai_canUseStudyControl);
                    if (children.length === 1) target = children[0];
                }
            }
            return { active: active, activeIndex: activeIndex, total: tabs.length, hasNext: Boolean(next),
                target: target || (next && cxai_findExplicitStudyNextPage(docs).target) || null };
        }
    }
    for (var j = 0; j < docs.length; j++) {
        var current = docs[j].querySelector('span.currents');
        if (!current || (current.getClientRects && !current.getClientRects().length)) continue;
        var siblings = Array.from(current.parentElement.children).filter(function (node) { return node.tagName === 'SPAN'; });
        var pos = siblings.indexOf(current);
        if (pos < 0) continue;
        var more = pos + 1 < siblings.length;
        return { active: current, activeIndex: pos, total: siblings.length, hasNext: more,
            target: more ? cxai_findExplicitStudyNextPage(docs).target : null };
    }
    if (hasTabs) return { uncertain: true };
    var explicit = cxai_findExplicitStudyNextPage(docs);
    if (explicit.found) return { active: explicit.target, activeIndex: -1, total: 0, hasNext: true, target: explicit.target };
    return null;
}

function cxai_studyControlLabel(node, labels) {
    return [node.textContent, node.getAttribute('aria-label'), node.getAttribute('title')].some(function (value) {
        return labels.indexOf(String(value || '').trim()) !== -1;
    });
}

function cxai_findExplicitStudyNextPage(docs) {
    var usable = [], found = false;
    docs.forEach(function (doc) {
        Array.from(doc.querySelectorAll('.prev_next.next, a[rel="next"], [aria-label="下一页"], [title="下一页"], button, a, [role="button"]'))
            .forEach(function (node) {
                if (!cxai_studyControlLabel(node, ['下一页']) ||
                    node.closest && node.closest('form, .CeYan, .questionLi, #cxai-float-root')) return;
                found = true;
                if (node.id !== 'prevNextFocusNext' && !cxai_studyControlLabel(node, ['下一节', '下一章']) &&
                    cxai_canUseStudyControl(node)) usable.push(node);
            });
    });
    return { found: found, target: usable.length === 1 ? usable[0] : null };
}

function cxai_findStudyChapterConfirmation(doc) {
    if (!doc) return null;
    var candidates = [];
    Array.from(doc.querySelectorAll('.maskDiv.jobFinishTip, #jobFinishTip')).forEach(function (root) {
        if (!cxai_canUseStudyControl(root)) return;
        var prompt = root.querySelector('.jobLimitTip, .con03 > p');
        if (!prompt || !/^当前章节还有任务点未完成[，,]是否去完成[？?]?$/.test(String(prompt.textContent || '').replace(/\s+/g, ''))) return;
        var buttons = Array.from(root.querySelectorAll('a.nextChapter, button.nextChapter, [role="button"].nextChapter'))
            .filter(function (node) { return cxai_canUseStudyControl(node) && cxai_studyControlLabel(node, ['下一节']) &&
                !(node.closest && node.closest('form')); });
        if (buttons.length === 1 && candidates.indexOf(buttons[0]) === -1) candidates.push(buttons[0]);
    });
    return candidates.length === 1 ? candidates[0] : null;
}

function cxai_canConfirmStudyChapterLeave(route, proof) {
    if (!proof || proof.kind !== 'queue') return false;
    if (localStorage.getItem('cxaiSetting.searchEnabled') === 'false') return true;
    return localStorage.getItem('cxaiSetting.sub') !== 'true' && (
        !!_cxaiChapterDraftLeave && _cxaiChapterDraftLeave.inventory === proof.inventory &&
            cxai_sameStudyRoute(_cxaiChapterDraftLeave.route, route) || cxai_hasSavedChapterDraft(route));
}

function cxai_waitStudyChapterConfirmation(route, proof) {
    if (_cxaiStudyChapterConfirmation) _cxaiStudyChapterConfirmation.cancel();
    if (!cxai_canConfirmStudyChapterLeave(route, proof) ||
        !cxai_isStudyNavigationEnabled() || cxai_isPaused()) return null;
    var epoch = _cxaiTaskNavigationEpoch, page = cxai_findStudyPageNavigation(route);
    var deadline = Date.now() + 8000, timer = null, open = true;
    var win = route.topDoc && route.topDoc.defaultView;
    var waiter = { cancel: cancel };
    function cancel() {
        if (!open) return;
        open = false;
        if (timer !== null) clearTimeout(timer);
        if (win && win.removeEventListener) win.removeEventListener('pagehide', cancel);
        if (_cxaiStudyChapterConfirmation === waiter) _cxaiStudyChapterConfirmation = null;
    }
    function check() {
        timer = null;
        if (!open) return;
        if (epoch !== _cxaiTaskNavigationEpoch || cxai_isPaused() || !cxai_isStudyNavigationEnabled() ||
            !cxai_canConfirmStudyChapterLeave(route, proof) || !cxai_chapterCanNavigate(route, proof)) { cancel(); return; }
        var latest = cxai_findStudyPageNavigation(route);
        if (page ? !latest || latest.uncertain || latest.active !== page.active || latest.activeIndex !== page.activeIndex ||
            latest.total !== page.total || latest.hasNext !== page.hasNext : latest) { cancel(); return; }
        var target = cxai_findStudyChapterConfirmation(route.topDoc);
        if (target) {
            cancel();
            cxai_logger(localStorage.getItem('cxaiSetting.searchEnabled') !== 'false' ?
                '草稿已保存，确认进入下一节；未提交测验' : '已确认略过未完成测验，进入下一节；未提交测验', 'blue');
            target.click();
            return;
        }
        if (Date.now() >= deadline) { cancel(); return; }
        timer = setTimeout(check, 150);
    }
    _cxaiStudyChapterConfirmation = waiter;
    if (win && win.addEventListener) win.addEventListener('pagehide', cancel);
    timer = setTimeout(check, 0);
    return waiter;
}

function cxai_scheduleStudyNavigation(navigate, delay, route, proof) {
    if (_cxaiStudyNavigationTimer != null || cxai_isPaused() || !cxai_isStudyNavigationEnabled()) return;
    route = route || cxai_captureStudyRoute();
    var epoch = _cxaiTaskNavigationEpoch;
    var timer = setTimeout(function () {
        if (_cxaiStudyNavigationTimer !== timer) return;
        _cxaiStudyNavigationTimer = null;
        if (epoch === _cxaiTaskNavigationEpoch && !cxai_isPaused() && cxai_isStudyNavigationEnabled() && cxai_chapterCanNavigate(route, proof)) navigate();
    }, delay || 0);
    _cxaiStudyNavigationTimer = timer;
}
function cxai_toNext(route, proof) {
    if (cxai_isPaused() || _cxaiStudyNavigationTimer != null || _cxaiStudyNavigationRequest) return;
    route = route || cxai_captureStudyRoute();
    if (!cxai_chapterCanNavigate(route, proof)) return;
    if (!cxai_isStudyNavigationEnabled()) {
        cxai_logger('课程自动翻页已关闭，保留当前页面', 'gray');
        return;
    }
    function scheduleNextPage(sub) {
        cxai_logger(sub.total ? '本课时还有下一页（' + (sub.activeIndex + 1) + '/' + sub.total + '）' : '本课时还有下一页', 'blue');
        cxai_scheduleStudyNavigation(function () {
            var latest = cxai_findStudyPageNavigation(route);
            if (!latest || latest.activeIndex !== sub.activeIndex || !latest.hasNext ||
                (sub.activeIndex >= 0 ? latest.active !== sub.active : sub.active && latest.active !== sub.active)) return;
            if (!latest.target) {
                cxai_logger('未找到可用的课时页签，请手动打开课时内的下一页；未暂停其他任务', 'orange');
                return;
            }
            latest.target.click();
        }, 5000, route, proof);
    }
    var sub = cxai_findStudyPageNavigation(route);
    if (sub && sub.uncertain) {
        cxai_logger('无法确认当前课时页签，未自动跳到下一节', 'orange');
        return;
    }
    if (sub && sub.hasNext) { scheduleNextPage(sub); return; }
    var epoch = _cxaiTaskNavigationEpoch, request = cxai_refreshCourseList();
    _cxaiStudyNavigationRequest = request;
    function samePage() {
        var latest = cxai_findStudyPageNavigation(route);
        return sub ? !!latest && latest.active === sub.active && latest.activeIndex === sub.activeIndex &&
            latest.total === sub.total && latest.hasNext === sub.hasNext : !latest;
    }
    function current() {
        return _cxaiStudyNavigationRequest === request && epoch === _cxaiTaskNavigationEpoch &&
            !cxai_isPaused() && cxai_isStudyNavigationEnabled() && cxai_chapterCanNavigate(route, proof) && samePage();
    }
    function retrySamePage() {
        if (samePage()) cxai_toNext(route, proof);
    }
    request.then((res) => {
        if (!current()) return;
        if (!res) {
            cxai_logger('课程列表为空，5秒后重试', 'red')
            cxai_scheduleStudyNavigation(retrySamePage, 5000, route, proof)
            return
        }

        // “下一节”只用于课时页签已走完的情况。
        function clickNextChapterBtn() {
            if (cxai_isPaused() || epoch !== _cxaiTaskNavigationEpoch ||
                !cxai_chapterCanNavigate(route, proof) || !samePage()) return false;
            var focusBtn = route.topDoc && route.topDoc.querySelector('#prevNextFocusNext');
            if (!cxai_canUseStudyControl(focusBtn)) {
                focusBtn = route.topDoc && route.topDoc.querySelector('#mainid > .prev_next.next');
            }
            if (!cxai_canUseStudyControl(focusBtn) || cxai_studyControlLabel(focusBtn, ['下一页', '下一题']) ||
                (focusBtn.id !== 'prevNextFocusNext' && !cxai_studyControlLabel(focusBtn, ['下一节', '下一章']))) return false;
            var confirmation = cxai_waitStudyChapterConfirmation(route, proof);
            try { focusBtn.click(); }
            catch (error) { if (confirmation) confirmation.cancel(); throw error; }
            return true;
        }

        if (cxaiCfg.review || !cxaiCfg.work) {
            cxai_logger('本课时已无未完成页面，准备切换到下一章节', 'blue')
            cxai_scheduleStudyNavigation(() => { clickNextChapterBtn() }, 5000, route, proof)
            return
        }
        let _t = []
        $.each($(res).find('li'), (_, t) => {
            let curid = $(t).find('.posCatalog_select').attr('id'),
                status = $(t).find('.prevHoverTips').text(),
                name = $(t).find('.posCatalog_name').attr('title');
            if (curid && curid.indexOf('cur') != -1) {
                _t.push({ 'curid': curid, 'status': status, 'name': name })
            }
        })

        let _curChaterId = (function () {
            try { return $('#coursetree', window.parent.document).find('.posCatalog_active').attr('id'); }
            catch (_) { return null; }
        })();
        let _curIndex = _t.findIndex((item) => item['curid'] == _curChaterId)
        if (_curIndex < 0) {
            cxai_logger('课程目录未识别当前章节，未自动切换到下一节', 'orange');
            return;
        }
        for (_curIndex; _curIndex < _t.length - 1; _curIndex++) {
            let t = _t[_curIndex + 1]
            if (t['status'].indexOf('待完成') != -1) {
                cxai_scheduleStudyNavigation(() => {
                    if (clickNextChapterBtn()) cxai_showBox()
                }, 5000, route, proof)
                return
            } else if (t['status'].indexOf('闯关') != -1) {
                cxai_logger('当前为闯关模式，存在未完成任务点，脚本已暂停运行，请手动完成并点击下一章节', 'red')
                return
            } else if (t['status'].indexOf('开放') != -1) {
                cxai_logger('章节未开放', 'red')
                return
            } else {
                //  console.log(t)
            }
        }
        cxai_logger('此课程处理完毕', 'green')
    }).catch((err) => {
        if (!current()) return;
        cxai_logger('获取课程列表失败: ' + (err && err.message || err || '未知错误') + '，5秒后重试', 'red')
        cxai_scheduleStudyNavigation(retrySamePage, 5000, route, proof)
    }).finally(function () { if (_cxaiStudyNavigationRequest === request) _cxaiStudyNavigationRequest = null; });
}


function cxai_missonStart() {
    if (cxai_isPaused() || _cxaiTaskAdvanceTimer != null || cxai_getActiveTaskScope()) return;
    var route = cxai_captureStudyRoute();
    if (!_cxaiCardsQueueRoute || !cxai_sameStudyRoute(_cxaiCardsQueueRoute, route)) return;
    cxai_showBox();
    if (!cxai_mlist || !cxai_mlist.length) {
        cxai_logger('当前页队列已处理，准备切换页面', 'blue');
        cxai_toNext(route, { kind: 'queue', inventory: _cxaiCardsQueueInventory });
        return;
    }
    var task = cxai_mlist[0], dom = _domList[0], type = cxai_taskModuleType(task);
    if (type === 'workid' && localStorage.getItem('cxaiSetting.searchEnabled') === 'false') {
        cxai_missonWork(dom, task);
        return;
    }
    var ignorable = ['insertimage', 'insertanswerquestion', 'insertshare', 'insertquestion', 'insertdiscuss', 'insertsubject'].indexOf(type) >= 0;
    if (dom && dom._cxaiTaskCompleted || ignorable) {
        cxai_switchMission(task, cxai_createTaskScope(task, dom));
        return;
    }
    if ((!dom || dom._cxaiTaskMissing) && type !== 'knowledgeGraph' && type !== 'knowledge_graph') {
        cxai_logger('无法按任务 ID 唯一定位当前附件，已保留任务并暂停', 'red');
        cxai_setPaused(true);
        return;
    }
    switch (type) {
        case 'knowledgeGraph':
        case 'knowledge_graph': cxai_missonKnowledgeGraph(dom, task); return;
        case 'insertvideo':
        case 'insertaudio':
        case 'video':
            if (task.property && /^(?:insertvideo|insertaudio)$/.test(task.property.module)) {
                cxai_missonVideo(dom, task);
                return;
            }
            break;
        case 'workid': cxai_missonWork(dom, task); return;
        case 'document': cxai_missonDoucument(dom, task); return;
        case 'read': cxai_missonRead(dom, task); return;
        case 'insertbook': cxai_missonBook(dom, task); return;
    }
    cxai_logger('不支持的任务类型：' + (type || '未知') + '，已保留任务并暂停', 'orange');
    cxai_setPaused(true);
}

function cxai_switchMission(expectedTask, scope) {
    if (!scope || scope.task !== expectedTask || !scope.active() || !cxai_mlist ||
        cxai_mlist[0] !== expectedTask || !_domList) return false;
    var route = scope.route;
    scope.cancel('finished');
    cxai_mlist.shift();
    _domList.shift();
    cxai_scheduleTaskAdvance(route, cxai_mlist[0] || null);
    return true;
}

function cxai_refreshCourseList() {
    var params = cxai_parseUrlParams(), xhr;
    var promise = new Promise(function (resolve, reject) {
        xhr = $.ajax({
            url: _l.protocol + '//' + _l.host + '/mycourse/studentstudycourselist',
            type: 'GET',
            data: { courseId: params.courseid, chapterId: params.knowledgeid, clazzid: params.clazzid, mooc2: 1 },
            dataType: 'html', timeout: 15000,
            success: resolve,
            error: function (_xhr, status, error) { reject(error || new Error(status)); }
        });
    });
    promise.cancel = function () { if (xhr && typeof xhr.abort === 'function') { try { xhr.abort(); } catch (_) {} } };
    return promise;
}


// ═══════════════════════════════════════════════════════════════════════════════
//  § 6. 视频/音频任务
//  视频播放控制、倍速锁定、播放速率检测
// ═══════════════════════════════════════════════════════════════════════════════

function cxai_missonVideo(dom, obj) {
    var scope = cxai_createTaskScope(obj, dom);
    if (!scope.active()) return;
    var property = obj.property || {};
    var audio = property.module === 'insertaudio', label = audio ? '音频' : '视频';
    var name = property.name || label, target = dom && dom[0], startedAt = Date.now();
    if (audio ? !cxaiCfg.audio : !cxaiCfg.video) {
        cxai_logger('已按设置跳过' + label + '任务', 'gray');
        scope.timeout(function () { cxai_switchMission(obj, scope); }, 3000);
        return;
    }
    if (!cxaiCfg.review && cxai_taskIsAlreadyComplete(obj)) {
        cxai_logger(label + '：' + name + '已完成', 'gray');
        cxai_switchMission(obj, scope);
        return;
    }
    function retain(reason) {
        if (!scope.active()) return;
        cxai_logger(label + '：' + name + '，' + reason + '；已保留当前任务', 'orange');
        cxai_setPaused(true);
        scope.cancel('waiting_for_user');
    }
    function waitForMedia() {
        if (!scope.active()) return;
        var doc = cxai_studyFrameDocument(target), media;
        try { media = doc && doc.querySelector(audio ? 'audio, video' : 'video, audio'); } catch (_) {}
        if (!doc || !media) {
            if (Date.now() - startedAt < 15000) scope.timeout(waitForMedia, 500);
            else retain('未找到可播放的媒体');
            return;
        }
        var ending = false, playRequested = false, disposed = false;
        function play() {
            if (!scope.active() || disposed || ending || playRequested || media.ended || media.paused === false) return;
            playRequested = true;
            try {
                Promise.resolve(media.play()).then(function () { playRequested = false; }, function () {
                    playRequested = false;
                    if (!disposed && scope.active()) retain('浏览器未允许自动播放，请手动播放后继续');
                });
            } catch (_) {
                playRequested = false;
                retain('无法启动媒体，请手动播放后继续');
            }
        }
        var priorMuted = media.muted, audioNode = String(media.tagName).toUpperCase() === 'AUDIO';
        try { if (audioNode || !cxai_isPlaybackRateDisabled(doc)) media.playbackRate = cxai_getRate(); } catch (_) {}
        try { media.muted = true; } catch (_) {}
        function end() {
            if (!scope.active() || disposed || ending || media.isConnected === false) return;
            ending = true;
            // Media 'ended' is not sufficient evidence for a graded task point.
            var markedAt = Date.now();
            function check() {
                if (!scope.active() || disposed || media.isConnected === false) return;
                var container;
                try { container = target && target.closest && target.closest('.ans-attach-ct, .ans-job-ct'); } catch (_) {}
                var done = cxai_taskIsAlreadyComplete(obj) || container && container.classList && container.classList.contains('ans-job-finished');
                var graded = !!(container && container.classList && container.classList.contains('ans-job-ct')) ||
                    ['job', 'jobid', 'jobId'].some(function (key) { return obj[key] != null; }) ||
                    ['jobid', 'jobId', '_jobid'].some(function (key) { return property[key] != null; });
                if (done || !graded) {
                    cxai_logger(label + '：' + name + (done ? '已确认完成' : '已播放完毕'), 'green');
                    cxai_switchMission(obj, scope);
                } else if (Date.now() - markedAt < 8000) scope.timeout(check, 500);
                else retain('播放已结束，平台尚未确认任务完成');
            }
            scope.timeout(check, 1000);
        }
        var stopEnded = scope.listen(media, 'ended', end);
        var stopQuiz = scope.interval(function () {
            if (!ending && media.isConnected !== false) cxai_handleVideoQuiz(doc, scope);
        }, 5000);
        var stopTargetCheck = scope.interval(function () {
            if (media.isConnected === false) {
                dispose();
                startedAt = Date.now();
                waitForMedia();
            }
        }, 750);
        var unbindDispose = scope.onCleanup(dispose);
        function dispose() {
            if (disposed) return;
            disposed = true;
            unbindDispose(); stopEnded(); stopQuiz(); stopTargetCheck();
            try { media.pause(); } catch (_) {}
            try { media.muted = priorMuted; } catch (_) {}
        }
        if (media.ended) end(); else play();
    }
    waitForMedia();
}

    // 视频弹题处理（）
    function cxai_handleVideoQuiz(doc, taskScope) {
        if (taskScope && !taskScope.active() || cxai_isPaused()) return false;
        var container = doc.querySelector('.ans-videoquiz');
        if (!container) return false;
        var submitBtn = doc.querySelector('#videoquiz-submit');
        if (!submitBtn) return false;

        // 清除已失败记录
        if (!window._cxaiFailedVideoQuizzes) window._cxaiFailedVideoQuizzes = {};

        var quizText = container.innerText || '';
        if (window._cxaiFailedVideoQuizzes[quizText] && window._cxaiFailedVideoQuizzes[quizText] >= 2) {
            cxai_logger('视频弹题已重试2次，跳过', 'orange');
            var closeBtn = container.querySelector('.ans-videoquiz-close, a[title=关闭]');
            if (closeBtn) closeBtn.click();
            return true;
        }

        // 同一道弹题只允许一个在途请求：搜题耗时可能超过轮询间隔，防止重复请求/重复点选提交
        if (!window._cxaiVideoQuizInFlight) window._cxaiVideoQuizInFlight = {};
        if (window._cxaiVideoQuizInFlight[quizText]) return true;
        var token = {};
        window._cxaiVideoQuizInFlight[quizText] = token;
        var unregisterQuiz = taskScope && taskScope.onCleanup(_releaseQuiz);
        function _releaseQuiz() {
            if (unregisterQuiz) unregisterQuiz();
            if (window._cxaiVideoQuizInFlight[quizText] === token) delete window._cxaiVideoQuizInFlight[quizText];
        }
        function currentQuiz() {
            return (!taskScope || taskScope.active()) && !cxai_isPaused() && container.isConnected !== false &&
                doc.querySelector('.ans-videoquiz') === container;
        }
        
        var optionNodes = Array.prototype.slice.call(container.querySelectorAll('.ans-videoquiz-opt label'));
        if (optionNodes.length === 0) { _releaseQuiz(); return false; }
        
        var optionTexts = optionNodes.map(function (label) {
            return (label.innerText || label.textContent || '').trim();
        });
        
        var inputTypes = optionNodes.map(function (label) {
            var input = label.querySelector('input');
            return input ? input.type : '';
        });
        var isMultiple = inputTypes.indexOf('checkbox') !== -1;
        var isJudge = !isMultiple && optionTexts.length === 2 && optionTexts.some(function (t) {
            return /正确|错误|对|错|是|否|true|false/i.test(t);
        });
        
        var question = quizText || '视频弹题';
        var typeName = isMultiple ? '多选题' : (isJudge ? '判断题' : '单选题');
        
        var prompt = cxai_buildPrompt({ type: typeName, question: question, options: optionTexts });
        cxai_getAnswer(isMultiple ? 1 : 0, prompt).then(function (agrs) {
            if (!currentQuiz()) { _releaseQuiz(); return; }
            var matchedIndexes = [];
            if (isJudge) {
                var parsedJudge = cxai_parseJudgeAnswer(agrs);
                var judgeIndex = parsedJudge === null ? -1 : cxai_findJudgeOptionIndex(optionTexts, parsedJudge === 'true');
                if (judgeIndex >= 0) matchedIndexes = [judgeIndex];
            } else {
                matchedIndexes = cxai_matchOptionIndexes(optionTexts, agrs, isMultiple);
            }
            
            if (matchedIndexes.length === 0) {
                cxai_logger('视频弹题未匹配到答案，跳过', 'orange');
                if (!window._cxaiFailedVideoQuizzes[quizText]) window._cxaiFailedVideoQuizzes[quizText] = 0;
                window._cxaiFailedVideoQuizzes[quizText]++;
                var closeBtn = container.querySelector('.ans-videoquiz-close, a[title=关闭]');
                if (closeBtn) closeBtn.click();
                _releaseQuiz();
                return;
            }

            var directControls = cxai_optionControls(true);
            var questionContext = cxai_captureQuestionContext(container);
            directControls.silentStage = true;
            directControls.context = {
                meta: questionContext.meta,
                check: function () {
                    questionContext.check();
                    if (typeof taskScope !== 'undefined' && taskScope && !taskScope.active()) {
                        var staleQuiz = new Error('视频任务已切换');
                        staleQuiz._cancelled = true;
                        throw staleQuiz;
                    }
                }
            };
            return cxai_applyChoiceIndexes({ length: optionNodes.length, toArray: function () { return optionNodes; } }, matchedIndexes, isMultiple, directControls).then(function () {
                try { directControls.context.check(); } catch (_) { _releaseQuiz(); return; }
                if (doc.querySelector('.ans-videoquiz') !== container || doc.querySelector('#videoquiz-submit') !== submitBtn) {
                    _releaseQuiz();
                    return;
                }
                cxai_logger('视频弹题选项已核对', 'green');
                submitBtn.click();
                var closeBtn = container.querySelector('.ans-videoquiz-close, a[title=关闭]');
                if (closeBtn) closeBtn.click();
                _releaseQuiz();
            }, function (error) {
                _releaseQuiz();
                if (!(error && (error._cancelled || error._paused))) cxai_logger('视频弹题选项未能核对，未执行提交', 'orange');
            });
        }).catch(function (_e) {
            if (!currentQuiz()) { _releaseQuiz(); return; }
            // 只处理仍是当前媒体任务的弹题结果。
            cxai_logger('视频弹题搜题失败，跳过', 'orange');
            if (!window._cxaiFailedVideoQuizzes[quizText]) window._cxaiFailedVideoQuizzes[quizText] = 0;
            window._cxaiFailedVideoQuizzes[quizText]++;
            var closeBtn = container.querySelector('.ans-videoquiz-close, a[title=关闭]');
            if (closeBtn) closeBtn.click();
            _releaseQuiz();
        });
        return true;
    }

function cxai_isPlaybackRateDisabled(iframeDocument) {
    try {
        var items = iframeDocument.querySelectorAll('.vjs-playback-rate .vjs-menu-content .vjs-menu-item');
        return items.length === 0;
    } catch (_) {
        return false;
    }
}


// ═══════════════════════════════════════════════════════════════════════════════
//  § 7. 读书/文档/阅读任务
//  书籍、文档、阅读类任务点处理
// ═══════════════════════════════════════════════════════════════════════════════

function cxai_inspectDocumentReader(target) {
    try {
        var doc = target.contentDocument;
        if (!doc || !/^(interactive|complete)$/.test(doc.readyState)) return null;
        var frame = doc.getElementById('panView');
        if (frame && /^(IFRAME|FRAME)$/.test(frame.tagName)) doc = frame.contentDocument;
        if (!doc || !/^(interactive|complete)$/.test(doc.readyState) || !doc.querySelector('.fileBox li')) return null;
        return doc.scrollingElement || null;
    } catch (_) { return null; }
}

function cxai_waitDocumentTask(dom, task, label, reader) {
    if (typeof cxai_getActiveTaskScope === 'function' && cxai_getActiveTaskScope()) return;
    var scope = cxai_createTaskScope(task, dom);
    if (!scope.active()) return;
    var target = dom && (dom[0] || dom);
    var property = task.property || {};
    var title = label + '：' + (property.title || property.bookname || property.name || '未命名');
    var started = Date.now(), scroller = null;
    if (cxaiCfg.task && task.jobid === undefined && !property.jobid && !property.jobId && task.job !== true) {
        cxai_logger(title + '，当前设置不处理非任务点', 'gray');
        cxai_switchMission(task, scope);
        return;
    }
    function check() {
        if (!scope.active()) return;
        var container = target && typeof target.closest === 'function' &&
            target.closest('.ans-attach-ct, .ans-job-ct');
        if (cxai_taskIsAlreadyComplete(task) || (container && container.classList.contains('ans-job-finished'))) {
            cxai_logger(title + '，页面已确认完成', 'green');
            cxai_switchMission(task, scope);
            return;
        }
        if (Date.now() - started >= 60000) {
            cxai_logger(title + '，暂未收到页面完成状态，已保留任务', 'orange');
            scope.cancel('document_pending');
            cxai_setPaused(true);
            return;
        }
        if (reader && localStorage.getItem('cxaiSetting.documentReaderFallback') === 'true' && target) {
            var view = cxai_inspectDocumentReader(target);
            if (view && (!scroller || scroller === view) && view.clientHeight > 0) {
                scroller = view;
                var max = Math.max(0, view.scrollHeight - view.clientHeight);
                if (view.scrollTop < max) view.scrollTop = Math.min(max, view.scrollTop + Math.max(1, view.clientHeight * 0.8));
            }
        }
        scope.timeout(check, 1000);
    }
    cxai_logger(title + '，等待页面完成状态', 'gray');
    check();
}

function cxai_missonBook(dom, obj) { return cxai_waitDocumentTask(dom, obj, '读书', false); }
function cxai_missonDoucument(dom, obj) { return cxai_waitDocumentTask(dom, obj, '文档', true); }
function cxai_missonRead(dom, obj) { return cxai_waitDocumentTask(dom, obj, '阅读', false); }


// 知识图谱任务处理（）
function cxai_missonKnowledgeGraph(dom, obj) {
    var scope = cxai_createTaskScope(obj, dom);
    if (!scope.active()) return;
    var target = dom && dom[0], name = obj.property && obj.property.name || '知识图谱';
    var root = target && String(target.tagName).toUpperCase() === 'IFRAME' ? cxai_studyFrameDocument(target) : target;
    function retain() {
        if (!scope.active()) return;
        cxai_logger('知识图谱：' + name + '，未确认展开状态，已保留任务', 'orange');
        cxai_setPaused(true);
        scope.cancel('graph_retained');
    }
    function expanded() {
        try {
            var graph = root && (root.matches && root.matches('.knowledge-graph-content, .graph-content') ? root : root.querySelector('.knowledge-graph-content, .graph-content'));
            return !!graph && graph.isConnected !== false && (typeof graph.getClientRects !== 'function' || graph.getClientRects().length > 0);
        } catch (_) { return false; }
    }
    if (!root) { retain(); return; }
    var button;
    try { button = root.querySelector('.knowledge-graph-expand, .expand-btn, [title="展开"], a[title="展开"]'); } catch (_) {}
    if (button) {
        try { button.click(); } catch (_) { retain(); return; }
    }
    scope.timeout(function () {
        if (expanded()) cxai_switchMission(obj, scope);
        else retain();
    }, 2000);
}


// ═══════════════════════════════════════════════════════════════════════════════
//  § 8. 测验/作业答题
//  作业/测验自动处理流程
// ═══════════════════════════════════════════════════════════════════════════════

function cxai_missonWork(dom, obj) {
    var scope = cxai_createTaskScope(obj, dom);
    if (!scope.active()) return;
    if (cxai_skipDisabledChapterQuiz(scope)) return;
    if (!cxaiCfg.work || cxaiCfg.task && obj.jobid === undefined) {
        cxai_logger('已按设置跳过此测验', 'gray');
        cxai_switchMission(obj, scope);
        return;
    }
    if (obj.jobid !== undefined) {
        var params = new URLSearchParams({ workId: String(obj.jobid).replace(/^work-/, ''),
            courseId: _defaults.courseid, clazzId: _defaults.clazzId, knowledgeId: _defaults.knowledgeid,
            jobId: obj.jobid, enc: obj.enc });
        var quizWeb = _l.protocol + '//' + _l.host + '/work/phone/work?' + params.toString();
        scope.timeout(function () { cxai_startDoQuizCyWork(0, dom, quizWeb, scope); }, 3000);
    } else scope.timeout(function () { cxai_startDoCyWork(0, dom, scope); }, 3000);
}

function cxai_skipDisabledChapterQuiz(scope) {
    if (localStorage.getItem('cxaiSetting.searchEnabled') !== 'false' || !scope || !scope.active() ||
        cxai_taskModuleType(scope.task) !== 'workid') return false;
    cxai_logger('自动搜题已关闭，略过本章节测验；未填答、未提交，继续后续课程内容', 'blue');
    return cxai_switchMission(scope.task, scope);
}


var _cxaiChapterActionStates = Object.create(null);

function cxai_getAccessibleWorkDocument(frame) {
    try {
        var node = frame && (frame[0] || frame);
        if (!node) return null;
        if (node.nodeType === 9) return node;
        return node.contentDocument || (node.contentWindow && node.contentWindow.document) || null;
    } catch (_) { return null; }
}

function cxai_getOwnerWorkFrame(doc) {
    try { return doc && doc.defaultView && doc.defaultView.frameElement || null; } catch (_) { return null; }
}

function cxai_getWorkSubmitConfirmations(doc, frame) {
    var docs = [], candidates = [], current = doc, owner = frame;
    for (var depth = 0; current && depth < 6 && docs.indexOf(current) < 0; depth++) {
        docs.push(current);
        try {
            owner = owner || current.defaultView && current.defaultView.frameElement;
            current = owner && owner.ownerDocument;
            owner = null;
        } catch (_) { break; }
    }
    docs.forEach(function (entry) {
        Array.from(entry.querySelectorAll('#workpop, #confirmSubWin')).forEach(function (root) {
            if (!cxai_canUseStudyControl(root)) return;
            var prompt = root.querySelector('#popcontent, #tipContent, .con03 > p');
            var text = String(prompt && prompt.textContent || '').replace(/\s+/g, '');
            var complete = /^(?:确认|确定)提交[？?]?$/.test(text);
            var incomplete = /^您还有未做完的.{1,30}[，,]确认提交吗[？?]?$/.test(text);
            if (!complete && !(incomplete && localStorage.getItem('cxaiSetting.force') === 'true')) return;
            var buttons = Array.from(root.querySelectorAll('#popok, a.bluebtn, #okBtn'))
                .filter(function (node) { return cxai_canUseStudyControl(node) &&
                    /^(?:提交|确定)$/.test(String(node.textContent || '').trim()); });
            if (buttons.length === 1 && candidates.indexOf(buttons[0]) < 0) candidates.push(buttons[0]);
        });
    });
    return candidates;
}

function cxai_workResponseOutcome(xhr) {
    if (!xhr || xhr.status < 200 || xhr.status >= 300) return { known: true, ok: false, message: '保存请求未成功' };
    var body = xhr.responseJSON;
    if (!body) { try { body = JSON.parse(xhr.responseText); } catch (_) {} }
    if (!body || typeof body !== 'object') return { known: false, ok: false };
    var positive = function (value) { return value === true || value === 1 || value === 'true' || value === 'success'; };
    var negative = function (value) { return value === false || value === -1 || value === 'false' || value === 'error' || value === 'fail'; };
    if (negative(body.status) || negative(body.success) || body.code && Number(body.code) >= 400) {
        return { known: true, ok: false, message: String(body.msg || body.message || '服务器未确认保存') };
    }
    var ok = positive(body.status) || positive(body.success) || body.code === 200 || body.code === '200';
    return { known: ok, ok: ok, submitted: positive(body.submitted) || positive(body.isSubmitted),
        redirect: typeof body.url === 'string' ? body.url : '', message: String(body.msg || body.message || '') };
}

function cxai_workStatusSnapshot(doc, frame) {
    var scopes = [], status = [], done = false, activeDoc = doc;
    if (frame) activeDoc = cxai_getAccessibleWorkDocument(frame);
    if (activeDoc) scopes.push(activeDoc);
    var currentFrame = frame;
    for (var depth = 0; currentFrame && depth < 5; depth++) {
        try {
            var container = currentFrame.closest && currentFrame.closest('.ans-attach-ct, .ans-job-ct');
            if (container && container.classList.contains('ans-job-finished')) done = true;
            if (currentFrame.parentElement) scopes.push(currentFrame.parentElement);
            var ownerWindow = currentFrame.ownerDocument && currentFrame.ownerDocument.defaultView;
            currentFrame = ownerWindow && ownerWindow.frameElement;
        } catch (_) { break; }
    }
    scopes.forEach(function (scope) {
        try {
            Array.prototype.forEach.call(scope.querySelectorAll('.testTit_status'), function (node) {
                var value = String(node.textContent || '').trim();
                if (value && status.indexOf(value) < 0) status.push(value);
            });
        } catch (_) {}
    });
    return { status: status.join('|'), done: done, accessible: !!activeDoc };
}

function cxai_waitForWorkAction(options) {
    return new Promise(function (resolve, reject) {
        var doc = options.document, win = doc && doc.defaultView;
        if (!win) { reject(new Error('测验文档不可访问，未执行保存或提交')); return; }
        var frame = options.frame || null, mode = options.mode, initial = cxai_workStatusSnapshot(doc, frame);
        var initialHref = '', initialTask = cxai_mlist && cxai_mlist[0];
        try { initialHref = String(doc.location.href); } catch (_) {}
        var expectedIds = typeof cxai_taskIdentityValues === 'function' ? cxai_taskIdentityValues(initialTask) : [];
        var settled = false, confirmed = false, responseSaved = false, acknowledgedHref = '', interval, timer, activated = false;
        var frameOwner = frame && frame.ownerDocument, frameParent = frame && frame.parentElement;
        var namespace = '.cxaiWorkVerify' + Date.now() + Math.random().toString(16).slice(2);
        var listeners = [], pendingRequests = [], formAction = null;
        try {
            var trigger = options.actionNode, form = trigger && (trigger.form || trigger.closest && trigger.closest('form'));
            if (form && form.action) formAction = new URL(form.action, initialHref);
        } catch (_) {}
        var allowedIds = expectedIds.slice();
        documentIds(doc).concat(formAction ? requestIds(formAction) : []).forEach(function (id) {
            if (allowedIds.indexOf(id) < 0) allowedIds.push(id);
        });
        function cleanup() {
            clearInterval(interval); clearTimeout(timer);
            listeners.forEach(function (entry) { try { entry.off(namespace); } catch (_) {} });
        }
        function finish(error, result) {
            if (settled) return;
            settled = true; cleanup();
            if (error) reject(error); else resolve(result);
        }
        function currentContext() {
            if (options.taskScope && !options.taskScope.active()) return false;
            if (typeof cxai_isPaused === 'function' && cxai_isPaused()) return false;
            if (initialTask && (!cxai_mlist || cxai_mlist[0] !== initialTask)) return false;
            try {
                if (frame && (frame.isConnected === false || frame.ownerDocument !== frameOwner ||
                    frame.parentElement !== frameParent)) return false;
                var loaded = frame && cxai_getAccessibleWorkDocument(frame);
                if (frame && loaded !== doc) {
                    if (mode !== 'submit' || !responseSaved) return false;
                    if (!loaded || !loaded.location || /^about:blank(?:[?#]|$)/i.test(String(loaded.location.href))) return true;
                    var actual = new URL(String(loaded.location.href)), original = new URL(initialHref);
                    if (actual.origin !== original.origin) return false;
                    var ids = documentIds(loaded);
                    if (ids.some(function (id) { return allowedIds.indexOf(id) < 0; })) return false;
                    if (ids.length) return true;
                    if (!acknowledgedHref) return false;
                    var expected = new URL(acknowledgedHref, initialHref);
                    actual.hash = expected.hash = '';
                    actual.searchParams.sort(); expected.searchParams.sort();
                    return actual.href === expected.href;
                }
                if (initialHref && String(doc.location.href) !== initialHref) return false;
                if (win.document && win.document !== doc) return false;
            } catch (_) { return false; }
            return true;
        }
        function documentIds(candidate) {
            try {
                var fields = {};
                Array.from(candidate.querySelectorAll('input[name], input[id]')).forEach(function (input) {
                    var key = input.name || input.id;
                    if (/^(?:workid|jobid)$/i.test(key || '')) fields[key] = input.value;
                });
                return requestIds(new URL(String(candidate.location.href)), fields);
            } catch (_) { return []; }
        }
        function requestIds(url, data) {
            var values = [];
            function add(key, value) {
                if (!/^(?:workid|jobid)$/i.test(String(key)) || value === undefined || value === null || String(value) === '') return;
                value = String(value);
                if (values.indexOf(value) < 0) values.push(value);
                if (/^work-/.test(value) && values.indexOf(value.slice(5)) < 0) values.push(value.slice(5));
            }
            url.searchParams.forEach(function (value, key) { add(key, value); });
            if (typeof data === 'string') {
                try { data = JSON.parse(data); } catch (_) {
                    try { new URL('https://fixture.invalid/?' + data.replace(/^\?/, '')).searchParams.forEach(function (value, key) { add(key, value); }); } catch (_) {}
                    data = null;
                }
            }
            if (data && typeof data === 'object') Object.keys(data).forEach(function (key) { add(key, data[key]); });
            return values;
        }
        function isWorkMutation(settings) {
            var method = String(settings && (settings.type || settings.method) || 'GET').toUpperCase();
            if (method === 'GET' || method === 'HEAD') return false;
            try {
                var url = new URL(String(settings && settings.url || ''), initialHref), base = new URL(initialHref);
                if (url.origin !== base.origin) return false;
                var isFormAction = formAction && url.origin === formAction.origin && url.pathname === formAction.pathname;
                if (!isFormAction && !/(?:^|\/)work\/(?:[^/]+\/)*(?:addstudentwork[^/]*|save[^/]*|submit[^/]*|commit[^/]*|finish[^/]*)$/i.test(url.pathname)) return false;
                var ids = requestIds(url, settings && settings.data);
                if (ids.length && allowedIds.length && !ids.every(function (value) { return allowedIds.indexOf(value) >= 0; })) return false;
                return true;
            } catch (_) { return false; }
        }
        function onSend(_event, xhr, settings) {
            if (!settled && activated && currentContext() && isWorkMutation(settings) && pendingRequests.indexOf(xhr) < 0) pendingRequests.push(xhr);
        }
        function onComplete(_event, xhr, settings) {
            if (settled || pendingRequests.indexOf(xhr) < 0 || !isWorkMutation(settings)) return;
            if (!currentContext()) { finish(new Error('任务已暂停或测验页面已变化，未继续推进；请核查保存状态')); return; }
            var outcome = cxai_workResponseOutcome(xhr);
            if (outcome.known && !outcome.ok) { finish(new Error(outcome.message || '服务器拒绝保存')); return; }
            if (outcome.ok) {
                responseSaved = true;
                if (outcome.redirect) acknowledgedHref = outcome.redirect;
                if (mode === 'save') finish(null, { saved: true, submitted: false });
                else if (outcome.submitted) finish(null, { saved: true, submitted: true });
            }
        }
        [win.jQuery, win.$].forEach(function (jq, index, all) {
            if (typeof jq !== 'function' || all.indexOf(jq) !== index) return;
            try {
                var target = jq(doc);
                if (target && typeof target.on === 'function') {
                    target.on('ajaxSend' + namespace, onSend);
                    target.on('ajaxComplete' + namespace, onComplete);
                    listeners.push(target);
                }
            } catch (_) {}
        });
        function tick() {
            if (settled) return;
            if (!currentContext()) { finish(new Error('已暂停或测验页面已变化，未继续确认或推进；请核查测验状态')); return; }
            var snapshot = cxai_workStatusSnapshot(doc, frame);
            var complete = !initial.done && snapshot.done || snapshot.status !== initial.status && /已完成|待批阅|已提交/.test(snapshot.status);
            if (complete) { finish(null, { saved: true, submitted: true }); return; }
            if (mode === 'save' && responseSaved) { finish(null, { saved: true, submitted: false }); return; }
            if (mode === 'submit' && !confirmed && typeof options.confirm === 'function') {
                try { confirmed = options.confirm() === true; } catch (error) { finish(error); }
            }
        }
        interval = setInterval(tick, 200);
        timer = setTimeout(function () { finish(new Error(mode === 'submit' ? '尚未确认提交结果，已保留此测验且不会自动重复提交' : '尚未收到服务器保存成功确认，已保留此测验')); }, options.timeout || 25000);
        try {
            activated = true;
            var result = options.activate();
            if (result && typeof result.then === 'function') result.catch(function (error) { finish(error); });
            tick();
        } catch (error) { finish(error); }
    });
}


function cxai_finishChapterQuiz(options) {
    var task = cxai_mlist && cxai_mlist[0], taskScope = options.taskScope;
    if (taskScope && (taskScope.task !== task || !taskScope.active())) return Promise.resolve(false);
    var identities = cxai_taskIdentityValues(task);
    var doc = options.document;
    if (!doc || !doc.defaultView) { cxai_logger('未找到可访问的测验文档，已保留当前任务', 'red'); return Promise.resolve(false); }
    var key = identities.join('|');
    if (!key) { try { key = doc.location.href; } catch (_) { key = 'current-work'; } }
    if (_cxaiChapterActionStates[key]) return _cxaiChapterActionStates[key];
    var blocked = options.skipped > 0 || typeof _cxaiAutoSubmitBlocked !== 'undefined' && _cxaiAutoSubmitBlocked;
    var enabled = localStorage.getItem('cxaiSetting.sub') === 'true';
    var force = enabled && localStorage.getItem('cxaiSetting.force') === 'true';
    if (typeof _cxaiWriteVerificationFailed !== 'undefined' && _cxaiWriteVerificationFailed) {
        cxai_logger('至少一道题的控件状态未确认，已停止自动保存和提交，请人工核对', 'orange');
        return Promise.resolve(false);
    }
    var requiresReview = typeof _cxaiChapterReviewPending !== 'undefined' && _cxaiChapterReviewPending;
    var submit = enabled && !requiresReview && localStorage.getItem('cxaiSetting.searchEnabled') !== 'false' && (!blocked || force);
    var win = doc.defaultView, frame = options.frame || null;
    var previousConfirmations = submit ? cxai_getWorkSubmitConfirmations(doc, frame) : [];
    function clickButton(button, fallback) {
        var node = button && (button[0] || button);
        if (node && typeof node.click === 'function') return node.click();
        if (fallback && typeof win[fallback] === 'function') return win[fallback]();
        throw new Error('未找到' + (submit ? '提交' : '保存') + '入口，未执行操作');
    }
    function confirmOnce() {
        if (localStorage.getItem('cxaiSetting.sub') !== 'true' || localStorage.getItem('cxaiSetting.searchEnabled') === 'false') {
            throw new Error('自动提交或自动搜题已关闭，未点击测验确认');
        }
        var currentDoc = frame ? cxai_getAccessibleWorkDocument(frame) : doc;
        if (!currentDoc) return false;
        var candidates = cxai_getWorkSubmitConfirmations(currentDoc, frame);
        if (candidates.length !== 1 || previousConfirmations.indexOf(candidates[0]) >= 0) return false;
        candidates[0].click();
        return true;
    }
    cxai_logger(submit ? (blocked ? '存在未完成题目，按已开启的强制提交设置处理；正在核实提交结果' : '测验作答完成，正在提交并核实结果') : '正在保存测验草稿并等待服务器确认', blocked ? 'orange' : 'blue');
    var promise = cxai_waitForWorkAction({
        document: doc, frame: frame, mode: submit ? 'submit' : 'save', taskScope: taskScope,
        actionNode: submit ? options.submitButton && (options.submitButton[0] || options.submitButton) : options.saveButton && (options.saveButton[0] || options.saveButton),
        activate: function () { if (cxai_isPaused() || taskScope && !taskScope.active()) throw new Error('任务已暂停或页面已变化，未执行保存或提交'); return submit ? clickButton(options.submitButton, 'btnBlueSubmit') : clickButton(options.saveButton, 'noSubmit'); },
        confirm: submit ? confirmOnce : null
    }).then(function (result) {
        if (taskScope && !taskScope.active() || task && (!cxai_mlist || cxai_mlist[0] !== task)) {
            cxai_logger('保存结果已确认，但当前任务已更换；未继续操作旧任务队列', 'orange');
            return false;
        }
        cxai_logger(result.submitted ? '服务器已确认测验提交完成' : '服务器已确认草稿保存；此测验仍待提交', result.submitted ? 'green' : 'orange');
        if (!result.submitted && result.saved && taskScope && localStorage.getItem('cxaiSetting.sub') !== 'true') {
            cxai_recordChapterDraft(taskScope.route, task);
        }
        var actionCallback = result.submitted ? options.onComplete : options.onDraft;
        if (typeof actionCallback === 'function') actionCallback(result);
        return true;
    }).catch(function (error) {
        if (taskScope && !taskScope.active()) return false;
        if (typeof cxai_markQuestionFailed === 'function') cxai_markQuestionFailed();
        cxai_logger((error && error.message || '保存或提交结果未确认') + '；请手动核查后刷新重试', 'red');
        return false;
    });
    _cxaiChapterActionStates[key] = promise;
    return promise;
}

var _cxaiQuizWorkRunning = false;
var _cxaiQuizSkipped = 0;
function cxai_doQuizWork($dom, taskScope) {
    if (_cxaiQuizWorkRunning || taskScope && !taskScope.active()) return;
    var $cy = $dom.find('.Wrappadding form');
    var TimuList = $cy.find('.zquestions .Py-mian1');
    if (!TimuList.length) { cxai_logger('测验题目尚未加载，未执行答题或提交；请检查后重试', 'red'); return; }
    _cxaiQuizWorkRunning = true;
    if (taskScope) {
        var workDoc = TimuList[0] && TimuList[0].ownerDocument;
        taskScope.onCleanup(function () { _cxaiQuizWorkRunning = false; });
        TimuList._cxaiTaskScope = taskScope;
        TimuList._cxaiWorkDoc = workDoc;
        TimuList._cxaiWorkFrame = cxai_getOwnerWorkFrame(workDoc);
    }
    _cxaiQuizSkipped = 0;
    _cxaiAutoSubmitBlocked = false;
    _cxaiWriteVerificationFailed = false;
    _cxaiChapterReviewPending = false;
    $subBtn = $cy.find('.zquestions .zsubmit .btn-ok-bottom');
    $okBtn = $dom.find('#okBtn');
    $saveBtn = $cy.find('.zquestions .zsubmit .btn-save');
    cxai_startDoQuizTimu(0, TimuList);
}


function cxai_startDoQuizTimu(index, TimuList) {
    var taskScope = TimuList._cxaiTaskScope;
    if (taskScope && (!taskScope.active() || !cxai_chapterWorkDocCurrent(TimuList._cxaiWorkDoc, TimuList._cxaiWorkFrame))) return;
    if (cxai_isPaused()) {
        if (!_cxaiPauseMsgShown) { cxai_logger('⏸ 任务已暂停，5 秒后继续下一题...', 'warn'); _cxaiPauseMsgShown = true; }
        setTimeout(() => { cxai_startDoQuizTimu(index, TimuList) }, 5000);
        return;
    }
    if (index === TimuList.length) {
        var workDoc = TimuList[0] && TimuList[0].ownerDocument || $saveBtn[0] && $saveBtn[0].ownerDocument;
        cxai_finishChapterQuiz({
            document: workDoc,
            frame: cxai_getOwnerWorkFrame(workDoc),
            saveButton: $saveBtn, submitButton: $subBtn, confirmButton: $okBtn,
            skipped: _cxaiQuizSkipped, taskScope: taskScope,
            onComplete: function () {
                if (taskScope && taskScope.active()) cxai_switchMission(taskScope.task, taskScope);
            },
            onDraft: function () {
                if (taskScope && taskScope.active()) {
                    if (localStorage.getItem('cxaiSetting.sub') === 'true') taskScope.cancel('work_retained');
                    else cxai_switchMission(taskScope.task, taskScope);
                }
            }
        }).then(function (confirmed) {
            if (!taskScope) { _cxaiQuizWorkRunning = false; return; }
            if (!confirmed && taskScope.active()) taskScope.cancel('work_retained');
        });
        return;
    }
    // 复合大题（阅读理解/材料题）：先遍历子题
    let $subQuestions = $(TimuList[index]).find('.reading_answer')
    if ($subQuestions && $subQuestions.length > 0) {
        let parentQuestion = cxai_tidyQuestion($(TimuList[index]).find('.Py-m1-title, .mark_name').first().html() || '')
        cxai_logger('检测到复合大题（含 ' + $subQuestions.length + ' 个子题），开始处理子题', 'blue')
        cxai_processSubQuestions(0, $subQuestions, parentQuestion, function () { return cxaiCfg.time }, function () { cxai_startDoQuizTimu(index + 1, TimuList) })
        return
    }
    if (cxai_handleAdvancedQuestion($(TimuList[index]), { index: index, total: TimuList.length }, function () {
        setTimeout(function () { cxai_startDoQuizTimu(index + 1, TimuList); }, cxaiCfg.time);
    })) return;
    // 获取当前题目所属的window对象 (可能是iframe)
    let contextWindow = TimuList[index] ? (TimuList[index].ownerDocument.defaultView || unsafeWindow) : unsafeWindow;
    let questionFull = $(TimuList[index]).find('.Py-m1-title').html()

// cxai_tidyStr / cxai_tidyQuestion 已上移到 § 4 顶层作用域（原定义在本函数内会导致跨函数调用抛 ReferenceError）

    let _question = cxai_tidyQuestion(questionFull).replace(/.*?\[.*?题\]\s*\n\s*/, '').trim()
    let _questionImages = cxaiExtractImages(questionFull)
    if (_questionImages.length > 0) { cxai_logger('检测到题目包含 ' + _questionImages.length + ' 张图片', 'blue') }
    var quizTypeInfo = cxai_getExamPreviewType($(TimuList[index]));
    let typeName = quizTypeInfo.typeName;
    let _type = quizTypeInfo.type;
    let _a = []
    let _answerTmpArr
    var check_answer_flag = 0;

    // 如果题型不在预设类型中，根据DOM结构自动识别题型
    if (_type === undefined) {
        cxai_logger('未知题型: ' + typeName + '，尝试自动识别', 'blue');

        // 检查选项列表特征
        let singleChoiceList = $(TimuList[index]).find('.answerList.singleChoice li');
        let multiChoiceList = $(TimuList[index]).find('.answerList.multiChoice li');

        if (singleChoiceList && singleChoiceList.length > 0) {
            _type = 0; // 单选题
            cxai_logger('自动识别为单选题', 'green');
        } else if (multiChoiceList && multiChoiceList.length > 0) {
            _type = 1; // 多选题
            cxai_logger('自动识别为多选题', 'green');
        } else {
            // 检查是否为填空题
            let tkList = $(TimuList[index]).find('.blankList2 input');
            if (tkList && tkList.length > 0) {
                _type = 2; // 填空题
                cxai_logger('自动识别为填空题', 'green');
            } else {
                // 判断题等其他情况
                let panduanList = $(TimuList[index]).find('.answerList.panduan li');
                if (panduanList && panduanList.length > 0) {
                    _type = 3; // 判断题
                    cxai_logger('自动识别为判断题', 'green');
                } else {
                    // 检查是否为简答题或材料题
                    let textareaList = $(TimuList[index]).find('textarea');
                    let editorList = $(TimuList[index]).find('.edui-editor');

                    if ((textareaList && textareaList.length > 0) || (editorList && editorList.length > 0)) {
                        _type = 4; // 简答题
                        cxai_logger('自动识别为简答题或材料题', 'green');
                    }
                }
            }
        }
    }

    cxai_trackQuestion({ index: index, total: TimuList.length, typeName: typeName, questionText: _question }, TimuList[index]);
    switch (_type) {
        case 0: {
            cxai_runChoiceQuestion($(TimuList[index]).find('.answerList.singleChoice li'), {
                node: TimuList[index], question: _question, type: 0, direct: true, stopOnFailure: true, continueOnReview: true,
                next: function () { cxai_startDoQuizTimu(index + 1, TimuList); },
                retry: function () { cxai_startDoQuizTimu(index, TimuList); }
            });
            break;
        }
        case 1: {
            cxai_runChoiceQuestion($(TimuList[index]).find('.answerList.multiChoice li'), {
                node: TimuList[index], question: _question, type: 1, direct: true, stopOnFailure: true, continueOnReview: true,
                next: function () { cxai_startDoQuizTimu(index + 1, TimuList); },
                retry: function () { cxai_startDoQuizTimu(index, TimuList); }
            });
            break;
        }
        case 2: {
            var $fillQuestion = $(TimuList[index]);
            var $fillBlocks = $fillQuestion.find('[data-editorindex]');
            var fillTargets = $fillBlocks.length ? cxai_makeQuizFillTargets($fillQuestion, contextWindow) : cxai_makeFillTargets($fillQuestion.find('.blankList2 input'));
            if (!fillTargets.length) {
                cxai_markQuestionFailed('未找到填空题输入区域，已停止自动提交');
                setTimeout(function () { cxai_startDoQuizTimu(index + 1, TimuList); }, cxaiCfg.time);
                break;
            }
            if (!cxai_isRedoMode() && cxai_fillFieldsComplete(fillTargets)) {
                cxai_logger('此题所有空均已作答，跳过', 'green');
                setTimeout(function () { cxai_startDoQuizTimu(index + 1, TimuList); }, 30);
                break;
            }
            var fillPrompt = cxai_buildPrompt({ type: '填空题', question: _question, blank_count: fillTargets.length });
            cxai_getAnswer(_type, fillPrompt).then(async function (answer) {
                await cxai_writeFillAnswers(answer, fillTargets);
                cxai_logger('填空题写入已核对，准备下一题', 'green');
                setTimeout(function () { cxai_startDoQuizTimu(index + 1, TimuList); }, cxaiCfg.time);
            }).catch(function (error) {
                if (error && error._paused) { setTimeout(function () { cxai_startDoQuizTimu(index, TimuList); }, 5000); return; }
                if (error && error._cancelled && !error._needsReview) return;
                cxai_markQuestionFailed(error && error.message || '填空题未完成，请手动核对', error);
                if (error && error._writeVerificationFailed) return;
                setTimeout(function () { cxai_startDoQuizTimu(index + 1, TimuList); }, cxaiCfg.time);
            });
            break;
        }
        case 3: {
            cxai_runChoiceQuestion($(TimuList[index]).find('.answerList.panduan li'), {
                node: TimuList[index], question: _question, type: 3, direct: true, stopOnFailure: true, continueOnReview: true,
                next: function () { cxai_startDoQuizTimu(index + 1, TimuList); },
                retry: function () { cxai_startDoQuizTimu(index, TimuList); }
            });
            break;
        }
        case 4:
        case 5:
        case 6: {
            var $quizTextQuestion = $(TimuList[index]);
            var quizTextTargets = $quizTextQuestion.find('[data-editorindex]').length ? cxai_makeQuizFillTargets($quizTextQuestion, contextWindow) : cxai_makeFillTargets(cxai_findAnswerTextareas($quizTextQuestion));
            var quizTextFormat = _type === 5 ? '根据题目要求完成写作，保留完整正文' : _type === 6 ? '根据题目要求完成翻译，保留完整正文' : '完整回答题目要求，保留必要步骤和换行';
            cxai_answerTextControls(quizTextTargets, _type, { type: typeName || '简答题', question: _question, answer_format: quizTextFormat }, $quizTextQuestion.find('.Py-m1-title').first()).then(function (result) {
                if (result.manual) return;
                cxai_logger(result.alreadyAnswered ? '此题所有文本区域均已作答，准备下一题' : '文本答案写入已核对，准备下一题', 'green');
                setTimeout(function () { cxai_startDoQuizTimu(index + 1, TimuList); }, result.alreadyAnswered ? 30 : cxaiCfg.time);
            }).catch(function (error) {
                if (error && error._paused) { setTimeout(function () { cxai_startDoQuizTimu(index, TimuList); }, 5000); return; }
                if (error && error._cancelled && !error._needsReview) return;
                cxai_markQuestionFailed(error && error.message || '文本题未完成，请手动核对', error);
                if (error && error._needsReview && !error._writeVerificationFailed) setTimeout(function () { cxai_startDoQuizTimu(index + 1, TimuList); }, cxaiCfg.time);
            });
            break;
        }
        default:
            cxai_markQuestionFailed('暂不支持此题型，已跳过，请手动核对：' + String(typeName || '未知题型'));
            setTimeout(() => { cxai_startDoQuizTimu(index + 1, TimuList) }, cxaiCfg.time)
            break
    }
}


function cxai_pollForElement(iframeDom, selector, interval, maxAttempts) {
    interval = interval || 2000;
    maxAttempts = (typeof maxAttempts === 'number' && maxAttempts > 0) ? maxAttempts : 60; // 默认 60 次 ≈ 2 分钟
    return new Promise(function (resolve) {
        var attempts = 0;
        var check = function () {
            try {
                var doc = $(iframeDom).contents()[0];
                if (doc) {
                    var el = doc.querySelector(selector);
                    if (el) return resolve(el);
                }
            } catch (e) { /* iframe未就绪或跨域 */ }
            attempts++;
            if (attempts >= maxAttempts) {
                cxai_logger('框架等待超时（' + Math.round(attempts * interval / 1000) + 's），上层将重试或跳过', 'red');
                return resolve(null);
            }
            if (attempts % 15 === 0) {
                cxai_logger('框架仍在加载中，已等待' + (attempts * interval / 1000) + '秒...请耐心等待', 'orange');
            }
            setTimeout(check, interval);
        };
        check();
    });
}


function cxai_setupAntiSleep() {
    if (_cxaiAntiSleepStarted) return;
    var AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    function tryStart() {
        if (_cxaiAntiSleepStarted) return;
        try {
            var ac = new AC();
            var osc = ac.createOscillator();
            var gain = ac.createGain();
            gain.gain.value = 0; // 完全静音
            osc.connect(gain);
            gain.connect(ac.destination);
            osc.start();
            _cxaiAntiSleepStarted = true;
            // visibilitychange 后某些浏览器会 suspend AudioContext，主动恢复
            document.addEventListener('visibilitychange', function () {
                try { if (ac.state === 'suspended') ac.resume(); } catch (_) { /* empty */ }
            });
        } catch (_) { /* ignore */ }
    }
    // 不在无用户手势时尝试创建 AudioContext（Chrome 会拦截并报警告），
    // 统一等待用户首次交互后再启动
    var onUserGesture = function () {
        tryStart();
        if (_cxaiAntiSleepStarted) {
            document.removeEventListener('click', onUserGesture, true);
            document.removeEventListener('keydown', onUserGesture, true);
            document.removeEventListener('touchstart', onUserGesture, true);
        }
    };
    document.addEventListener('click', onUserGesture, true);
    document.addEventListener('keydown', onUserGesture, true);
    document.addEventListener('touchstart', onUserGesture, true);
}


function cxai_setupAutoRefresh() {
    var stored = localStorage.getItem('cxaiSetting.autoRefresh');
    var enabled = stored !== null ? (stored === 'true') : false;
    if (!enabled) return;
    var minutes = parseInt(localStorage.getItem('cxaiSetting.autoRefreshMinutes'), 10);
    if (!isFinite(minutes) || minutes < 5) minutes = 30;
    setTimeout(function () {
        cxai_logger('已达到自动刷新时间（' + minutes + '分钟），3 秒后刷新页面...', 'orange');
        setTimeout(function () { try { window.location.reload(); } catch (_) { /* empty */ } }, 3000);
    }, minutes * 60 * 1000);
}


function cxai_chapterWorkDocCurrent(doc, frame) {
    if (!doc) return false;
    try {
        if (frame && (frame.isConnected === false || cxai_studyFrameDocument(frame) !== doc)) return false;
        return !doc.defaultView || !doc.defaultView.document || doc.defaultView.document === doc;
    } catch (_) { return false; }
}

function cxai_resolveChapterWorkHost(index, doms) {
    function isFrame(node) { return !!node && /^(?:IFRAME|FRAME)$/i.test(node.tagName || ''); }
    if (isFrame(doms)) return doms;
    var entry = doms && doms[index];
    if (isFrame(entry)) return entry;
    return entry && isFrame(entry[0]) ? entry[0] : null;
}

function cxai_findChapterWorkContentFrame(hostDoc) {
    if (!hostDoc) return null;
    var named = hostDoc.querySelector('iframe#frame_content');
    if (named && named.isConnected !== false) return named;
    var frames = hostDoc.querySelectorAll('iframe');
    return frames.length === 1 && frames[0].isConnected !== false ? frames[0] : null;
}

function cxai_startChapterWork(index, doms, scope, quizWeb) {
    if (!scope || !scope.active()) return;
    var task = scope.task, hostFrame = cxai_resolveChapterWorkHost(index, doms);
    var startedAt = Date.now(), timeout = 30000;
    function retain(message) {
        if (!scope.active()) return;
        cxai_logger(message + '；已保留当前测验，请检查或刷新本页', 'orange');
        scope.cancel('work_retained');
    }
    function waitForLoadedQuiz(frame, before) {
        if (!scope.active()) return;
        var doc = cxai_studyFrameDocument(frame), form = null;
        try {
            if (doc && doc !== before && doc.readyState === 'complete' && frame.isConnected !== false) {
                form = doc.querySelector('.Wrappadding form .zquestions .Py-mian1');
            }
        } catch (_) {}
        if (form) {
            cxai_doQuizWork($(doc), scope);
        } else if (Date.now() - startedAt < timeout) {
            scope.timeout(function () { waitForLoadedQuiz(frame, before); }, 500);
        } else retain('答题框架尚未就绪');
    }
    function waitForWorkStatus() {
        if (!scope.active()) return;
        var hostDoc = cxai_studyFrameDocument(hostFrame), frame, doc, status = '', desktop = false;
        try {
            frame = cxai_findChapterWorkContentFrame(hostDoc);
            doc = cxai_studyFrameDocument(frame);
            if (doc && doc.readyState === 'complete') {
                var statusNode = doc.querySelector('.newTestCon .newTestTitle .testTit_status');
                status = statusNode && String(statusNode.textContent || '').trim() || '';
                desktop = !!doc.querySelector('.CeYan .TiMu');
            }
        } catch (_) {}
        if (!status) {
            if (Date.now() - startedAt < timeout) scope.timeout(waitForWorkStatus, 500);
            else retain('测验状态尚未加载');
            return;
        }
        var redo = cxai_isRedoMode() && status.indexOf('已完成') !== -1;
        if (redo || /待做|待完成|重做|未达到/.test(status)) {
            if (!desktop && quizWeb) {
                startedAt = Date.now();
                try { frame.setAttribute('src', quizWeb); }
                catch (_) { retain('无法打开测验框架'); return; }
                waitForLoadedQuiz(frame, doc);
            } else if (desktop) {
                scope.timeout(function () {
                    if (cxai_studyFrameDocument(hostFrame) === hostDoc &&
                        cxai_findChapterWorkContentFrame(hostDoc) === frame &&
                        cxai_chapterWorkDocCurrent(doc, frame)) cxai_doWork(index, doms, frame, scope);
                    else retain('测验框架已变化');
                }, 5000);
            } else if (Date.now() - startedAt < timeout) {
                scope.timeout(waitForWorkStatus, 500);
            } else {
                retain('测验题目尚未加载');
            }
        } else if (/待批阅|已完成|已提交/.test(status)) {
            cxai_logger('平台显示测验' + status, 'blue');
            cxai_switchMission(task, scope);
        } else retain('测验状态暂不明确[' + status + ']');
    }
    if (!hostFrame) { retain('未找到测验框架'); return; }
    cxai_logger('等待测验框架加载...', 'purple');
    waitForWorkStatus();
}

function cxai_startDoQuizCyWork(index, doms, quizWeb, scope) {
    return cxai_startChapterWork(index, doms, scope, quizWeb);
}

function cxai_startDoCyWork(index, doms, scope) {
    return cxai_startChapterWork(index, doms, scope);
}

function cxai_getElement(parent, selector, timeout = 0) {
    
    return new Promise(resolve => {
        var result = parent.querySelector(selector);
        if (result) return resolve(result);
        var timer;
        const mutationObserver = window.MutationObserver || window.WebkitMutationObserver || window.MozMutationObserver;
        if (mutationObserver) {
            const observer = new mutationObserver(mutations => {
                for (var mutation of mutations) {
                    for (var addedNode of mutation.addedNodes) {
                        if (addedNode instanceof Element) {
                            result = addedNode.matches(selector) ? addedNode : addedNode.querySelector(selector);
                            if (result) {
                                observer.disconnect();
                                timer && clearTimeout(timer);
                                return resolve(result);
                            }
                        }
                    }
                }
            });
            observer.observe(parent, {
                childList: true,
                subtree: true
            });
            if (timeout > 0) {
                timer = setTimeout(() => {
                    observer.disconnect();
                    return resolve(null);
                }, timeout);
            }
        } else {
            const listener = e => {
                if (e.target instanceof Element) {
                    result = e.target.matches(selector) ? e.target : e.target.querySelector(selector);
                    if (result) {
                        parent.removeEventListener('DOMNodeInserted', listener, true);
                        timer && clearTimeout(timer);
                        return resolve(result);
                    }
                }
            };
            parent.addEventListener('DOMNodeInserted', listener, true);
            if (timeout > 0) {
                timer = setTimeout(() => {
                    parent.removeEventListener('DOMNodeInserted', listener, true);
                    return resolve(null);
                }, timeout);
            }
        }
    });
}


function cxai_missonHomeWork() {
    if (cxai_isPaused()) {
        if (!_cxaiPauseMsgShown) { cxai_logger('⏸ 任务已暂停，5 秒后重试...', 'warn'); _cxaiPauseMsgShown = true; }
        setTimeout(cxai_missonHomeWork, 5000);
        return;
    }
    cxai_logger('开始处理作业', 'green')
    let $_homeworktable = $('.mark_table').find('form')
    let TimuList = $_homeworktable.find('.questionLi')
    cxai_doHomeWork(0, TimuList)
}


function cxai_doHomeWork(index, TiMuList) {
    if (cxai_isPaused()) {
        if (!_cxaiPauseMsgShown) { cxai_logger('⏸ 任务已暂停，5 秒后继续下一题...', 'warn'); _cxaiPauseMsgShown = true; }
        setTimeout(() => { cxai_doHomeWork(index, TiMuList) }, 5000);
        return;
    }
    if (index === TiMuList.length) {
        cxai_logger('作业题目已全部完成', 'green')
        return
    }
    // 复合大题（阅读理解/材料题）：先遍历子题
    let $subQuestions = $(TiMuList[index]).find('.reading_answer')
    if ($subQuestions && $subQuestions.length > 0) {
        let parentQuestion = cxai_tidyQuestion($(TiMuList[index]).find('.mark_name').html() || '')
        cxai_logger('检测到复合大题（含 ' + $subQuestions.length + ' 个子题），开始处理子题', 'blue')
        cxai_processSubQuestions(0, $subQuestions, parentQuestion, function () { return cxaiCfg.time }, function () { cxai_doHomeWork(index + 1, TiMuList) })
        return
    }


    if (cxai_handleAdvancedQuestion($(TiMuList[index]), { index: index, total: TiMuList.length }, function () {
        setTimeout(function () { cxai_doHomeWork(index + 1, TiMuList); }, cxaiCfg.time);
    })) return;

    var homeTypeInfo = cxai_getExamPreviewType($(TiMuList[index]));
    let typeName = homeTypeInfo.typeName;
    let _type = homeTypeInfo.type;
    let _questionFull = $(TiMuList[index]).find('.mark_name').html()
    let _question = cxai_tidyQuestion(_questionFull).replace(/^[(].*?[)]/, '').trim()
    cxai_trackQuestion({ index: index, total: TiMuList.length, typeName: typeName, questionText: _question }, TiMuList[index]);
    let _a = []
    let _answerTmpArr, _textareaList
    var check_answer_flag = 0;

    // 如果题型不在预设类型中，根据DOM结构自动识别题型
    if (_type === undefined) {
        cxai_logger('未知题型: ' + typeName + '，尝试自动识别', 'blue');

        // 检查是否有选择题特征
        _answerTmpArr = $(TiMuList[index]).find('.stem_answer').find('.answer_p')
        if (_answerTmpArr && _answerTmpArr.length > 0) {
            _type = 0; // 假定为单选题

            // 检查是否有多个可选项
            let multiChoiceCheck = $(TiMuList[index]).find('.stem_answer input[type="checkbox"]');
            if (multiChoiceCheck && multiChoiceCheck.length > 0) {
                _type = 1; // 多选题
                cxai_logger('自动识别为多选题', 'green');
            } else {
                cxai_logger('自动识别为单选题', 'green');
            }
        }
        // 检查是否有文本输入框特征
        else {
            _textareaList = $(TiMuList[index]).find('.stem_answer').find('.subEditor textarea, .Answer .divText textarea, .Answer .divText .textDIV textarea, textarea[name^="answerEditor"], .edui-editor textarea');
            if (_textareaList && _textareaList.length > 0) {
                _type = 4; // 简答题
                cxai_logger('自动识别为简答题', 'green');
            }
        }
    }

    switch (_type) {
        case 0: {
            cxai_runChoiceQuestion($(TiMuList[index]).find('.stem_answer .answer_p'), {
                node: TiMuList[index], question: _question, type: 0, title: $(TiMuList[index]).find('.mark_name').first(),
                next: function () { cxai_doHomeWork(index + 1, TiMuList); },
                retry: function () { cxai_doHomeWork(index, TiMuList); }
            });
            break;
        }
        case 1: {
            cxai_runChoiceQuestion($(TiMuList[index]).find('.stem_answer .answer_p'), {
                node: TiMuList[index], question: _question, type: 1, title: $(TiMuList[index]).find('.mark_name').first(),
                next: function () { cxai_doHomeWork(index + 1, TiMuList); },
                retry: function () { cxai_doHomeWork(index, TiMuList); }
            });
            break;
        }
        case 2: {
            _textareaList = cxai_findAnswerTextareas($(TiMuList[index]));
            if (!_textareaList || !_textareaList.length) {
                cxai_markQuestionFailed('未找到填空题输入区域，请手动核对');
                setTimeout(function () { cxai_doHomeWork(index + 1, TiMuList); }, cxaiCfg.time);
                break;
            }
            if (!cxai_isRedoMode() && cxai_fillFieldsComplete(_textareaList)) {
                cxai_logger((index + 1) + ' 此题所有空均已作答，跳过', 'green');
                setTimeout(function () { cxai_doHomeWork(index + 1, TiMuList); }, 30);
                break;
            }
            _question = cxai_buildPrompt({ type: '填空题', question: _question, blank_count: _textareaList.length });
            cxai_getAnswer(_type, _question).then(async function (answer) {
                await cxai_writeFillAnswers(answer, _textareaList);
                cxai_logger('填空题写入已核对，准备下一题', 'green');
                setTimeout(function () { cxai_doHomeWork(index + 1, TiMuList); }, cxaiCfg.time);
            }).catch(function (error) {
                if (error && error._paused) { setTimeout(function () { cxai_doHomeWork(index, TiMuList); }, 5000); return; }
                if (error && error._cancelled && !error._paused) return;
                cxai_markQuestionFailed(error && error.message || '填空题未完成，请手动核对', error);
                if (error && error._writeVerificationFailed) return;
                setTimeout(function () { cxai_doHomeWork(index + 1, TiMuList); }, cxaiCfg.time);
            });
            break;
        }
        case 3: {
            cxai_runChoiceQuestion($(TiMuList[index]).find('.stem_answer .answer_p'), {
                node: TiMuList[index], question: _question, type: 3, title: $(TiMuList[index]).find('.mark_name').first(),
                next: function () { cxai_doHomeWork(index + 1, TiMuList); },
                retry: function () { cxai_doHomeWork(index, TiMuList); }
            });
            break;
        }
        case 4:
        case 5:
        case 6: {
            var homeTextFields = cxai_findAnswerTextareas($(TiMuList[index]));
            var homeTextFormat = _type === 5 ? '根据题目要求完成写作，保留完整正文' : _type === 6 ? '根据题目要求完成翻译，保留完整正文' : '完整回答题目要求，保留必要步骤和换行';
            cxai_answerTextControls(homeTextFields, _type, { type: typeName || '简答题', question: _question, answer_format: homeTextFormat }, $(TiMuList[index]).find('.mark_name').first()).then(function (result) {
                if (result.manual) return;
                cxai_logger(result.alreadyAnswered ? '此题所有文本区域均已作答，准备下一题' : '文本答案写入已核对，准备下一题', 'green');
                setTimeout(function () { cxai_doHomeWork(index + 1, TiMuList); }, result.alreadyAnswered ? 30 : cxaiCfg.time);
            }).catch(function (error) {
                if (error && error._paused) { setTimeout(function () { cxai_doHomeWork(index, TiMuList); }, 5000); return; }
                if (error && error._cancelled && !error._paused) return;
                cxai_markQuestionFailed(error && error.message || '文本题未完成，请手动核对', error);
            });
            break;
        }
        default: {
            var fallbackFields = cxai_findAnswerTextareas($(TiMuList[index]));
            if (!fallbackFields.length) {
                cxai_markQuestionFailed('未找到与此题对应的答题控件，请手动核对');
                return;
            }
            cxai_answerTextControls(fallbackFields, 4, { type: typeName || '未知题型', question: _question },
                $(TiMuList[index]).find('.mark_name').first()).then(function (result) {
                if (result.manual) return;
                setTimeout(function () { cxai_doHomeWork(index + 1, TiMuList); }, cxaiCfg.time);
            }).catch(function (error) {
                if (error && error._paused) { setTimeout(function () { cxai_doHomeWork(index, TiMuList); }, 5000); return; }
                if (error && error._cancelled) return;
                cxai_markQuestionFailed(error && error.message || '文本题写入未确认，请手动核对', error);
            });
            break;
        }
    }
}


var _cxaiAntiSleepStarted = false;


// ═══════════════════════════════════════════════════════════════════════════════
//  § 8b. 随堂练习 / 章节测验（/page/quiz/stu/answerQuestion）
//  题目容器 .question-item → 题型判定 → AI/题库作答 → 自动提交
// ═══════════════════════════════════════════════════════════════════════════════

var _cxaiQuizPracticeRunning = false;

function cxai_getQuizPracticeType($item) {
    var typeText = ($item.find('.grey-text').first().text() || '').replace(/\s+/g, '')
    var className = String($item.attr('class') || '')
    if (typeText.indexOf('多选') !== -1 || className.indexOf('multiple-choice') !== -1) return { type: 1, name: '多选题' }
    if (typeText.indexOf('判断') !== -1) return { type: 3, name: '判断题' }
    if (typeText.indexOf('填空') !== -1 || $item.find('.option-fill-list').length > 0) return { type: 2, name: '填空题' }
    if (/(简答|问答|论述|名词解释|计算题|材料题|写作|翻译)/.test(typeText) || $item.find('.short-answer-textarea').length > 0) {
        return { type: 4, name: typeText.replace(/^\[|\]$/g, '') || '简答题' }
    }
    if (typeText.indexOf('单选') !== -1 || className.indexOf('single-choice') !== -1) return { type: 0, name: '单选题' }
    return { type: -1, name: typeText || '未知题型' }
}

function cxai_getQuizPracticeQuestionText($item) {
    var $name = $item.find('.question-name').first().clone()
    $name.find('.grey-text').remove()
    var text = ($name.text() || '').replace(/\s+/g, ' ').trim()
    return cxai_tidyQuestion(text) || '随堂练习题'
}

function cxai_getQuizPracticeOptions($item) {
    return $item.find('.option-list > li').map(function () {
        var $clone = $(this).clone()
        $clone.find('.option-letter').remove()
        return cxai_tidyStr($clone.text()) || ''
    }).get()
}

function cxai_getQuizPracticeFillInputs($item) {
    return $item.find('input.ofl-ipt, .option-fill-list input, .option-fill-list textarea').filter(function () {
        return !this.disabled && !this.readOnly && (this.tagName === 'TEXTAREA' || /^(?:text|search|number|tel|url|email)$/.test(String(this.type || 'text').toLowerCase()));
    });
}

function cxai_getQuizPracticeTextarea($item) {
    var $ta = $item.find('.short-answer-textarea textarea').first()
    if ($ta.length === 0) $ta = $item.find('textarea').first()
    return $ta
}

function cxai_isQuizPracticeAnswered($item, type) {
    if (type === 0 || type === 1 || type === 3) {
        var count = cxai_selectedOptionCount($item.find('.option-list > li'), true);
        return type === 1 ? count > 0 : count === 1;
    }
    if (type === 2) {
        return cxai_fillFieldsComplete(cxai_getQuizPracticeFillInputs($item));
    }
    if (type === 4) return $.trim(cxai_getQuizPracticeTextarea($item).val() || '') !== ''
    return false
}

// 用原生 value setter 写值并派发 input/change/blur，绕开 Vue/React 受控组件拦截
function cxai_setQuizPracticeValue($element, value) {
    var element = $element.get(0)
    if (!element) return
    var text = value == null ? '' : String(value)
    try {
        var proto = element.tagName === 'TEXTAREA' ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype
        var descriptor = Object.getOwnPropertyDescriptor(proto, 'value')
        if (descriptor && descriptor.set) descriptor.set.call(element, text)
        else element.value = text
    } catch (_) {
        element.value = text
    }
    try {
        element.dispatchEvent(new Event('input', { bubbles: true }))
        element.dispatchEvent(new Event('change', { bubbles: true }))
        element.dispatchEvent(new Event('blur', { bubbles: true }))
    } catch (_) { /* empty */ }
}

function cxai_setQuizPracticeOptionState($options, selectedIndexes) {
    var selected = {}
    selectedIndexes.forEach(function (index) { selected[index] = true })
    $options.each(function (index) {
        var $option = $(this)
        var shouldSelect = !!selected[index]
        var isSelected = $option.hasClass('active') || $option.hasClass('selected') || $option.hasClass('checked')
        if (shouldSelect !== isSelected) {
            try { this.click() } catch (_) { $option.trigger('click') }
        }
    })
}

function cxai_appendQuizPracticeAnswer($item, answer) {
    if (localStorage.getItem('cxaiSetting.alterTitle') !== 'true') return
    if (!answer || $item.attr('data-cxai-answer-appended') === 'true') return
    var $name = $item.find('.question-name').first()
    if ($name.length === 0) return
    $('<p></p>').css('font-weight', 'bold').text('答案：' + answer).appendTo($name)
    $item.attr('data-cxai-answer-appended', 'true')
}

function cxai_getQuizPracticeSubmitButton() {
    var candidates = $('button, input[type="button"], input[type="submit"], .van-button, .submit-btn, .submit, [role="button"]').filter(function () {
        if (this.disabled) return false
        if (!$(this).is(':visible')) return false
        var text = ($(this).text() || $(this).val() || '').replace(/\s+/g, '')
        var className = typeof this.className === 'string' ? this.className : ''
        if (text === '提交' || (text.indexOf('提交') !== -1 && text.length <= 8)) return true
        return /(?:^|[-_\s])submit(?:$|[-_\s])/i.test(' ' + className + ' ')
    })
    return candidates.last()
}

// 选项文本 → 索引匹配（字母 → 精确 → 模糊），随堂练习与子题共用
function cxai_matchOptionIndexes(optionTexts, answer, isMultiple) {
    if (isMultiple) return cxaiFindMultipleIndices(optionTexts, answer);
    var idx = cxaiFindAnswerIndex(optionTexts, answer);
    return idx >= 0 ? [idx] : [];
}

function cxai_continueQuizPractice(index, questions, state) {
    var wait = Number(cxaiCfg.time)
    if (!isFinite(wait) || wait < 300) wait = 2500
    wait += Math.floor(Math.random() * 350)
    setTimeout(function () { cxai_doQuizPractice(index, questions, state) }, wait)
}

function cxai_finishQuizPractice(state) {
    cxai_logger('随堂练习处理完成，共 ' + state.total + ' 题，已作答 ' + state.answered + ' 题，失败 ' + state.failed + ' 题', state.failed ? 'orange' : 'green')
    var autoSubmit = localStorage.getItem('cxaiSetting.sub') === 'true'
    var forceSubmit = autoSubmit && localStorage.getItem('cxaiSetting.force') === 'true'
    if (!autoSubmit || localStorage.getItem('cxaiSetting.searchEnabled') === 'false') {
        cxai_logger('随堂练习未开启自动提交，已保留当前作答', 'blue')
        return
    }
    if (state.needsReview > 0) {
        cxai_logger('随堂练习含待人工核对的题目，已保留当前作答', 'orange');
        return;
    }
    if (state.writeUnverified > 0) {
        cxai_logger('至少一道题的控件回读未确认，已停止自动提交，请核对页面', 'orange');
        return;
    }
    if (state.failed > 0 && !forceSubmit) {
        cxai_logger('存在未完成题目，已停止提交；如需强制提交请开启「测验强制提交」', 'orange')
        return
    }
    var $submit = cxai_getQuizPracticeSubmitButton()
    if ($submit.length === 0) {
        cxai_logger('未找到随堂练习提交按钮，请手动提交', 'red')
        return
    }
    try {
        $submit.get(0).click()
        cxai_logger('已点击随堂练习提交入口，请核对页面是否收到提交回执', 'blue')
    } catch (_) {
        cxai_logger('随堂练习提交按钮点击失败，请手动提交', 'red')
    }
}

function cxai_doQuizPractice(index, questions, state) {
    if (cxai_isPaused()) {
        setTimeout(function () { cxai_doQuizPractice(index, questions, state) }, 5000)
        return
    }
    if (index >= questions.length) {
        var doneContext = cxai_captureQuestionContext(questions[questions.length - 1]);
        setTimeout(function finishWhenCurrent() {
            if (!doneContext.current()) return;
            if (cxai_isPaused()) { setTimeout(finishWhenCurrent, 500); return; }
            cxai_finishQuizPractice(state);
        }, 500);
        return
    }
    var $item = $(questions[index])
    if ($item.length === 0) {
        state.failed++
        cxai_continueQuizPractice(index + 1, questions, state)
        return
    }
    var typeInfo = cxai_getQuizPracticeType($item)
    cxai_trackQuestion({ index: index, total: questions.length, typeName: typeInfo.name }, $item[0]);
    if (typeInfo.type < 0) {
        state.failed++
        cxai_answerStage('failed', '题型未识别');
        cxai_logger('第' + (index + 1) + '题题型未识别，已跳过', 'red')
        cxai_continueQuizPractice(index + 1, questions, state)
        return
    }
    if (!cxai_isRedoMode() && cxai_isQuizPracticeAnswered($item, typeInfo.type)) {
        state.answered++
        cxai_answerStage('skipped', '保留已有作答');
        cxai_logger('第' + (index + 1) + '题已作答，已跳过', 'blue')
        cxai_continueQuizPractice(index + 1, questions, state)
        return
    }
    var question = cxai_getQuizPracticeQuestionText($item);
    cxai_currentQuestionMeta.questionText = question;
    var context = cxai_captureQuestionContext($item[0]);
    function advance() {
        if (context.current()) cxai_continueQuizPractice(index + 1, questions, state);
    }
    function fail(error) {
        if (!context.current() || error && error._cancelled && !error._paused && !error._needsReview) return;
        if (error && error._paused) {
            setTimeout(function () { if (context.current()) cxai_doQuizPractice(index, questions, state); }, 5000);
            return;
        }
        state.failed++;
        if (error && error._needsReview) state.needsReview = (state.needsReview || 0) + 1;
        if (error && error._writeVerificationFailed) state.writeUnverified = (state.writeUnverified || 0) + 1;
        var message = error && error.message || '题目未能核对';
        cxai_answerStage('failed', message, context.meta);
        cxai_logger('第' + (index + 1) + '题：' + message, 'orange');
        advance();
    }
    var choice = typeInfo.type === 0 || typeInfo.type === 1 || typeInfo.type === 3;
    var job = choice ? cxai_reviewChoiceAnswer($item.find('.option-list > li'), {
        type: typeInfo.type, question: question, texts: cxai_getQuizPracticeOptions($item), direct: true, context: context
    }) : cxai_answerTextControls(typeInfo.type === 2 ? cxai_getQuizPracticeFillInputs($item) : cxai_getQuizPracticeTextarea($item), typeInfo.type, {
        type: typeInfo.type === 2 ? '填空题' : '简答题',
        question: question,
        blank_count: typeInfo.type === 2 ? cxai_getQuizPracticeFillInputs($item).length : undefined
    }, $item.find('.question-name').first());
    return job.then(function (result) {
        if (!context.current()) return;
        if (result.manual) return fail(new Error('仅展示答案，等待手动核对'));
        if (result.alreadyAnswered) cxai_answerStage('skipped', '保留已有作答', context.meta);
        state.answered++;
        cxai_logger('第' + (index + 1) + '题：' + (result.alreadyAnswered ? '保留已有作答' : '已核对控件结果'), 'green');
        advance();
    }).catch(fail);
}


function cxai_missonQuizPractice() {
    if (_cxaiQuizPracticeRunning) return
    var questions = $('.question-item').toArray()
    if (questions.length === 0) {
        cxai_logger('未找到随堂练习题目', 'red')
        return
    }
    _cxaiQuizPracticeRunning = true
    var state = { total: questions.length, answered: 0, failed: 0, writeUnverified: 0 }
    cxai_logger('检测到随堂练习，共 ' + questions.length + ' 题，开始处理', 'green')
    cxai_doQuizPractice(0, questions, state)
}


// ═══════════════════════════════════════════════════════════════════════════════
//  § 8c. 复合大题子题循环（阅读理解 / 材料题）
//  大题背景 + 逐小题作答，供作业 / 测验 / 考试 / 整卷预览复用
// ═══════════════════════════════════════════════════════════════════════════════

function cxai_subOptionSelected(node) {
    var $node = $(node);
    var row = node && node.parentElement;
    if (node && (node.getAttribute || node.querySelector)) {
        var native = row && row.querySelector ? row.querySelector('input[type="radio"], input[type="checkbox"]') : null;
        if (native && typeof native.checked === 'boolean') return native.checked;
        return cxai_optionElementSelected(node) || cxai_optionElementSelected(row);
    }
    if ($node.attr('aria-checked') === 'true' || $node.prop('checked')) return true;
    var cls = ($node.attr('class') || '') + ' ' + ($node.parent().attr('class') || '') + ' ' + ($node.parent().find('span').attr('class') || '');
    return /(?:^|\s)(?:check_answer(?:_dx)?|cur|selected|checked|active)(?=\s|$)/.test(cls);
}

function cxai_processSubQuestions(subIndex, $subQuestions, parentQuestion, getDelay, onComplete, allAnswered) {
    allAnswered = allAnswered !== false;
    if (cxai_isPaused()) {
        setTimeout(function () { cxai_processSubQuestions(subIndex, $subQuestions, parentQuestion, getDelay, onComplete, allAnswered); }, 5000);
        return;
    }
    var delay = typeof getDelay === 'function' ? Number(getDelay()) : Number(cxaiCfg.time);
    if (!isFinite(delay) || delay < 0) delay = 2500;
    if (subIndex >= $subQuestions.length) {
        cxai_logger(allAnswered ? '该大题所有子题已完成' : '该大题仍有未完成子题，请手动核对', allAnswered ? 'green' : 'orange');
        if (typeof onComplete === 'function') setTimeout(function () { onComplete(allAnswered); }, delay);
        return;
    }
    var $subQ = $($subQuestions[subIndex]);
    var parentMeta = cxai_currentQuestionMeta;
    function nextSub(success, alreadyMarked, failure) {
        if (success === false) {
            allAnswered = false;
            if (!alreadyMarked) cxai_markQuestionFailed(failure && failure.message, failure);
        }
        cxai_currentQuestionMeta = parentMeta;
        setTimeout(function () { cxai_processSubQuestions(subIndex + 1, $subQuestions, parentQuestion, getDelay, onComplete, allAnswered); }, delay);
    }
    function failed(error) {
        if (error && error._paused) {
            cxai_currentQuestionMeta = parentMeta;
            setTimeout(function () { cxai_processSubQuestions(subIndex, $subQuestions, parentQuestion, getDelay, onComplete, allAnswered); }, 5000);
            return;
        }
        if (error && error._cancelled) {
            cxai_currentQuestionMeta = parentMeta;
            return;
        }
        nextSub(false, false, error);
    }
    var subQuestionText = ($subQ.find('.reader_answer_tit').text() || $subQ.find('.mark_name').text() || '').replace(/^\(\d+\)\s*/, '').trim();
    var fullQuestion = '[大题背景]\n' + parentQuestion + '\n\n[小题]\n' + subQuestionText;
    if (typeof cxai_handleAdvancedQuestion === 'function' && cxai_handleAdvancedQuestion($subQ, { question: fullQuestion }, function (ok) { nextSub(ok, !ok); })) return;
    var subType;
    var subTypeVal = parseInt($subQ.attr('qtype'), 10);
    var readTypeText = ($subQ.find('.read_type').text() || '').trim();
    if ([0, 1, 2, 3].indexOf(subTypeVal) !== -1) subType = subTypeVal;
    else if ([4, 5, 6, 7, 8, 9, 10].indexOf(subTypeVal) !== -1) subType = 4;
    else if (/单选/.test(readTypeText)) subType = 0;
    else if (/多选/.test(readTypeText)) subType = 1;
    else if (/填空/.test(readTypeText)) subType = 2;
    else if (/判断/.test(readTypeText)) subType = 3;
    else if (/简答|问答|论述|名词解释|计算|材料|写作|翻译/.test(readTypeText)) subType = 4;
    if (subType === undefined) return failed(new Error('题型未识别'));
    var $options = $subQ.find('.answerBg .answer_p');
    if (!$options.length) $options = $subQ.find('.stem_answer .answer_p');
    var $subTextareas = $subQ.find('textarea, .subEditor textarea, .divText textarea, textarea[name^="answerEditor"]');
    var hasAnswered = subType === 0 || subType === 1 || subType === 3 ? $options.toArray().some(cxai_subOptionSelected) : cxai_fillFieldsComplete($subTextareas);
    if (hasAnswered && !cxai_isRedoMode()) {
        cxai_logger('子题 ' + (subIndex + 1) + ' 已作答，跳过', 'green');
        return nextSub(true);
    }
    cxai_currentQuestionMeta = {
        index: parentMeta ? parentMeta.index : null,
        total: parentMeta ? parentMeta.total : null,
        typeName: ($subQuestions.parent().parent().attr('typename') || '阅读理解') + ' 第' + (subIndex + 1) + '小题',
        questionText: fullQuestion,
        questionRoot: $subQ[0]
    };
    if (typeof cxai_setQuestionStage === 'function') cxai_setQuestionStage('identified');
    if (subType === 0 || subType === 1 || subType === 3) {
        if (!$options.length) return failed(new Error('未找到可选择的选项'));
        var optionTexts = [];
        $options.each(function () { optionTexts.push(cxai_tidyStr($(this).html()) || ($(this).text() || '').replace(/^[A-Z]\s*(?:[.、．:：)]\s*|\s+)/, '').trim()); });
        var prompt = cxai_buildPrompt({
            type: subType === 0 ? '单选题' : subType === 1 ? '多选题' : '判断题',
            question: fullQuestion,
            options: optionTexts,
            answer_format: subType === 1 ? '只回答正确选项的大写字母，用|分隔' : subType === 3 ? '只回答正确或错误' : '只回答一个选项字母或选项全文'
        });
        cxai_getAnswer(subType, prompt).then(async function (answer) {
            var indexes = [];
            if (subType === 3) {
                var judge = cxai_parseJudgeAnswer(answer);
                var judgeIndex = judge === null ? -1 : cxai_findJudgeOptionIndex(optionTexts, judge === 'true');
                if (judgeIndex >= 0) indexes = [judgeIndex];
            } else indexes = cxai_matchOptionIndexes(optionTexts, answer, subType === 1);
            if (!indexes.length || indexes.some(function (index) { return index < 0 || index >= $options.length; }) || subType !== 1 && indexes.length !== 1) throw new Error('未匹配到完整答案');
            await cxai_applyChoiceIndexes($options, indexes, subType === 1);
            cxai_logger('子题 ' + (subIndex + 1) + ' 选项已核对', 'green');
            nextSub(true);
        }).catch(failed);
        return;
    }
    if (!$subTextareas.length) return failed(new Error('未找到可写入的文本输入框'));
    var textPrompt = cxai_buildPrompt({
        type: subType === 2 ? '填空题' : '简答题',
        question: fullQuestion,
        blank_count: subType === 2 ? $subTextareas.length : undefined,
        answer_format: subType === 2 ? '返回所有空的JSON字符串数组' : $subTextareas.length > 1 ? '按输入区域顺序返回恰好' + $subTextareas.length + '项的JSON字符串数组，完整作答' : '完整回答题目要求'
    });
    cxai_getAnswer(subType, textPrompt).then(async function (answer) {
        var values = subType === 2 || $subTextareas.length > 1 ? answer : [String(answer)];
        await cxai_writeFillAnswers(values, $subTextareas);
        cxai_logger('子题 ' + (subIndex + 1) + ' 文本写入已核对', 'green');
        nextSub(true);
    }).catch(failed);
}


// ═══════════════════════════════════════════════════════════════════════════════
//  § 9. 考试答题
//  单题考试、整卷预览、考试跳转
// ═══════════════════════════════════════════════════════════════════════════════

function cxai_missonExam() {
    if (cxai_isPaused()) {
        if (!_cxaiPauseMsgShown) { cxai_logger('⏸ 任务已暂停，5 秒后重试...', 'warn'); _cxaiPauseMsgShown = true; }
        setTimeout(cxai_missonExam, 5000);
        return;
    }
    let $_examtable = $('.mark_table').find('.whiteDiv')
    // 复合大题（阅读理解/材料题）：先遍历子题，全部完成后再跳下一题
    let $subQuestions = $_examtable.find('.reading_answer')
    if ($subQuestions && $subQuestions.length > 0) {
        let parentQuestion = cxai_tidyQuestion($_examtable.find('h3.mark_name').html() || '')
        cxai_logger('检测到复合大题（含 ' + $subQuestions.length + ' 个子题），开始处理子题', 'blue')
        cxai_processSubQuestions(0, $subQuestions, parentQuestion, function () { return cxaiCfg.time }, function () { cxai_toNextExam() })
        return
    }
    if (cxai_handleAdvancedQuestion($_examtable, {}, function () { cxai_toNextExam(); })) return;
    let _questionFull = cxai_tidyStr($_examtable.find('h3.mark_name').html().trim())
    var examTypeInfo = cxai_getExamPreviewType($_examtable);
    let typeName = examTypeInfo.typeName;
    let _qType = examTypeInfo.type;
    // 尝试从导航栏获取当前题号
    let _examCurIdx = null
    try {
        let $curLi = $('.mark_table .mark_li_list li.active, .mark_table .mark_li_list li.current')
        if ($curLi.length) _examCurIdx = parseInt($curLi.text().trim(), 10) - 1
    } catch (_) { /* empty */ }
    let _question = cxai_tidyQuestion(_questionFull.replace(/[(].*?分[)]/, '').replace(/^\s*/, ''))
    cxai_trackQuestion({ index: Number.isInteger(_examCurIdx) && _examCurIdx >= 0 ? _examCurIdx : null, total: null, typeName: typeName, questionText: _question }, $_examtable[0]);
    let $_ansdom = $_examtable.find('#submitTest').find('.stem_answer')
    let _answerTmpArr;
    let _a = []

    // 如果题型不在预设类型中，根据DOM结构自动识别题型
    if (_qType === undefined) {
        cxai_logger('未知题型: ' + typeName + '，尝试自动识别', 'blue');

        // 检查是否有选择题特征
        _answerTmpArr = $_ansdom.find('.clearfix.answerBg .fl.answer_p');
        if (_answerTmpArr && _answerTmpArr.length > 0) {
            _qType = 0; // 假定为单选题

            // 检查是否有多个可选项
            let multiChoiceCheck = $_ansdom.find('.clearfix.answerBg input[type="checkbox"]');
            if (multiChoiceCheck && multiChoiceCheck.length > 0) {
                _qType = 1; // 多选题
                cxai_logger('自动识别为多选题', 'green');
            } else {
                cxai_logger('自动识别为单选题', 'green');
            }
        }
        // 检查是否有文本输入框特征
        else {
            let _textareaList = $_ansdom.find('.Answer .divText .subEditor textarea, .Answer .divText .edui-editor, .Answer .divText textarea, textarea[name^="answerEditor"]');
            if (_textareaList && _textareaList.length > 0) {
                _qType = 4; // 简答题
                cxai_logger('自动识别为简答题', 'green');
            }
        }
    }

    switch (_qType) {
        case 0: {
            cxai_runChoiceQuestion($_ansdom.find('.clearfix.answerBg .fl.answer_p'), {
                node: $_examtable[0], question: _question, type: 0, stopOnFailure: true, title: $_examtable.find('h3.mark_name').first(),
                next: function () { cxai_toNextExam(); },
                retry: function () { cxai_missonExam(); }
            });
            break;
        }
        case 1: {
            cxai_runChoiceQuestion($_ansdom.find('.clearfix.answerBg .fl.answer_p'), {
                node: $_examtable[0], question: _question, type: 1, stopOnFailure: true, title: $_examtable.find('h3.mark_name').first(),
                next: function () { cxai_toNextExam(); },
                retry: function () { cxai_missonExam(); }
            });
            break;
        }
        case 2: {
            var $examFields = $_ansdom.find('.Answer .divText .subEditor textarea');
            if (!$examFields.length) $examFields = cxai_findAnswerTextareas($_ansdom);
            if (!$examFields.length) {
                cxai_markQuestionFailed('未找到填空题输入区域，请手动核对');
                setTimeout(cxai_toNextExam, cxaiCfg.time);
                break;
            }
            if (!cxai_isRedoMode() && cxai_fillFieldsComplete($examFields)) {
                cxai_logger('此题所有空均已作答，跳过', 'green');
                cxai_toNextExam();
                break;
            }
            _question = cxai_buildPrompt({ type: '填空题', question: _question, blank_count: $examFields.length });
            cxai_getAnswer(_qType, _question).then(async function (answer) {
                await cxai_writeFillAnswers(answer, $examFields);
                cxai_logger('填空题写入已核对，准备下一题', 'green');
                cxai_toNextExam();
            }).catch(function (error) {
                if (error && error._paused) { setTimeout(cxai_missonExam, 5000); return; }
                if (error && error._cancelled && !error._paused) return;
                cxai_markQuestionFailed(error && error.message || '填空题未完成，请手动核对', error);
                if (error && error._writeVerificationFailed) return;
                setTimeout(cxai_toNextExam, cxaiCfg.time);
            });
            break;
        }
        case 3: {
            cxai_runChoiceQuestion($_ansdom.find('.clearfix.answerBg .fl.answer_p'), {
                node: $_examtable[0], question: _question, type: 3, stopOnFailure: true, title: $_examtable.find('h3.mark_name').first(),
                next: function () { cxai_toNextExam(); },
                retry: function () { cxai_missonExam(); }
            });
            break;
        }
        case 4:
        case 5:
        case 6: {
            var examTextFields = cxai_findAnswerTextareas($_ansdom);
            var examTextFormat = _qType === 5 ? '根据题目要求完成写作，保留完整正文' : _qType === 6 ? '根据题目要求完成翻译，保留完整正文' : '完整回答题目要求，保留必要步骤和换行';
            cxai_answerTextControls(examTextFields, _qType, { type: typeName || '简答题', question: _question, answer_format: examTextFormat }, $_examtable.find('h3.mark_name').first()).then(function (result) {
                if (result.manual) return;
                cxai_logger(result.alreadyAnswered ? '此题所有文本区域均已作答，准备下一题' : '文本答案写入已核对，准备下一题', 'green');
                cxai_toNextExam();
            }).catch(function (error) {
                if (error && error._paused) { setTimeout(cxai_missonExam, 5000); return; }
                if (error && error._cancelled && !error._paused) return;
                cxai_markQuestionFailed(error && error.message || '文本题未完成，请手动核对', error);
            });
            break;
        }
        default: {
            var fallbackFields = cxai_findAnswerTextareas($_ansdom);
            if (!fallbackFields.length) {
                cxai_markQuestionFailed('未找到与此题对应的答题控件，请手动核对');
                return;
            }
            cxai_answerTextControls(fallbackFields, 4, { type: typeName || '未知题型', question: _question },
                $_examtable.find('h3.mark_name').first()).then(function (result) {
                if (result.manual) return;
                cxai_toNextExam();
            }).catch(function (error) {
                if (error && error._paused) { setTimeout(cxai_missonExam, 5000); return; }
                if (error && error._cancelled) return;
                cxai_markQuestionFailed(error && error.message || '文本题写入未确认，请手动核对', error);
            });
            break;
        }
    }
}


var _cxaiExamNavigationTimer = null, _cxaiExamNavigationTarget = null;
function cxai_toNextExam() {
    if (localStorage.getItem('cxaiSetting.examTurn') !== 'true') {
        cxai_logger('用户设置不自动跳转下一题，请手动点击', 'blue');
        return;
    }
    var $nextbtn = $('.mark_table').find('.whiteDiv').find('.nextDiv a.jb_btn');
    var node = $nextbtn && $nextbtn[0];
    if (!node || typeof node.click !== 'function') { cxai_logger('未找到下一题入口，请手动核对当前试题', 'orange'); return; }
    if (_cxaiExamNavigationTimer !== null && _cxaiExamNavigationTarget === node) return;
    if (_cxaiExamNavigationTimer !== null) clearTimeout(_cxaiExamNavigationTimer);
    _cxaiExamNavigationTarget = node;
    var meta = typeof cxai_currentQuestionMeta !== 'undefined' ? cxai_currentQuestionMeta : null;
    var href = typeof location !== 'undefined' ? String(location.href) : '';
    var delay = localStorage.getItem('cxaiSetting.examTurnTime') === 'true' ? 3000 + Math.floor(Math.random() * 4000) : 2000;
    function clearPending() { _cxaiExamNavigationTimer = null; _cxaiExamNavigationTarget = null; }
    function advanceWhenCurrent() {
        if (localStorage.getItem('cxaiSetting.examTurn') !== 'true' || node.isConnected === false ||
            typeof location !== 'undefined' && String(location.href) !== href ||
            typeof cxai_currentQuestionMeta !== 'undefined' && cxai_currentQuestionMeta !== meta) { clearPending(); return; }
        if (typeof cxai_isPaused === 'function' && cxai_isPaused()) {
            _cxaiExamNavigationTimer = setTimeout(advanceWhenCurrent, 250);
            return;
        }
        clearPending();
        node.click();
    }
    _cxaiExamNavigationTimer = setTimeout(advanceWhenCurrent, delay);
}


function cxai_missonExamPreview() {
    cxai_logger('进入整卷预览页面，开始处理考试', 'green')
    let TiMuList = $('.mark_table').find('.questionLi')
    if (!TiMuList || TiMuList.length === 0) {
        cxai_logger('未解析到题目，请确认页面已渲染', 'red')
        return
    }
    cxai_logger('共解析到 ' + TiMuList.length + ' 道题', 'blue')
    cxai_doExamPreview(0, TiMuList)
}


function cxai_saveExamPreviewQuestion($timu) {
    var node = $timu && $timu[0];
    if (!node || !node.ownerDocument) return Promise.reject(new Error('未找到当前题目，无法确认保存'));
    if (node._cxaiDraftSavePromise) return node._cxaiDraftSavePromise;
    var doc = node.ownerDocument;
    var initialHref = ''; try { initialHref = String(doc.location && doc.location.href || ''); } catch (_) {}
    var pageWin = doc.defaultView;
    try { if (typeof unsafeWindow !== 'undefined' && unsafeWindow.document === doc) pageWin = unsafeWindow; } catch (_) {}
    var mode = doc.getElementById('answerMode');
    if (mode && String(mode.value) !== '1') return Promise.reject(new Error('当前考试模式不支持逐题保存，请手动保存并核对'));
    if (!pageWin || typeof pageWin.submitForm !== 'function') return Promise.reject(new Error('未找到当前页面的逐题保存入口，请手动保存并核对'));
    var qid = String($timu.attr('data') || $timu.find('.questionId, input.questionId').first().val() || '');
    var target = qid ? doc.getElementById('sigleQuestionDiv_' + qid) : null;
    target = target || node;
    var promise = new Promise(function (resolve, reject) {
        var settled = false, idleTimer = null;
        var started = Date.now();
        var timeout = setTimeout(function () { finish(new Error('逐题保存超时，未确认本题已保存')); }, 20000);
        function finish(error) {
            if (settled) return;
            settled = true;
            clearTimeout(timeout);
            if (idleTimer !== null) clearTimeout(idleTimer);
            if (error) reject(error); else resolve(true);
        }
        function acknowledged(result) {
            if (settled) return;
            try {
                if (node.isConnected === false || target.isConnected === false || pageWin.document && pageWin.document !== doc ||
                    initialHref && String(doc.location && doc.location.href || '') !== initialHref) return finish(new Error('题目页面已变化，未继续推进旧题'));
            } catch (_) { return finish(new Error('题目页面已变化，未继续推进旧题')); }
            if (typeof cxai_isPaused === 'function' && cxai_isPaused()) return finish(new Error('任务已暂停，保存结果待手动核对；未继续推进'));
            if (typeof result === 'string') {
                try { result = JSON.parse(result); } catch (_) {
                    if (/^(?:true|success|ok)$/i.test(result.trim())) result = true;
                    else return finish(new Error('页面尚未确认本题保存成功'));
                }
            }
            var negative = function (value) { return value === false || value === 0 || value === -1 || typeof value === 'string' && /^(?:false|0|fail|failed|error)$/i.test(value.trim()); };
            if (result === null || negative(result)) return finish(new Error('页面报告本题保存失败'));
            if (result && typeof result === 'object') {
                if (negative(result.success) || negative(result.status)) return finish(new Error('页面报告本题保存失败'));
                if (result.code !== undefined && ![0, 200, '0', '200', 'SUCCESS'].includes(result.code)) return finish(new Error('页面尚未确认本题保存成功'));
            }
            // submitForm 的成功回调可能不带参数；只在该回调发生后确认保存。
            finish();
        }
        function sendWhenIdle() {
            if (settled) return;
            if (node.isConnected === false || target.isConnected === false) return finish(new Error('题目页面已变化，未确认本题保存状态'));
            if (typeof cxai_isPaused === 'function' && cxai_isPaused()) return finish(new Error('任务已暂停，本题仍待保存'));
            if (pageWin.submitOnce) {
                if (Date.now() - started >= 6000) return finish(new Error('上一项保存仍在进行，本题未重复提交'));
                idleTimer = setTimeout(sendWhenIdle, 100);
                return;
            }
            try {
                var pageJq = typeof pageWin.jQuery === 'function' ? pageWin.jQuery : $;
                pageWin.submitForm.call(pageWin, true, pageJq(target), acknowledged);
            } catch (error) {
                finish(new Error('逐题保存调用失败：' + (error && error.message || '未知错误')));
            }
        }
        sendWhenIdle();
    });
    node._cxaiDraftSavePromise = promise;
    return promise.then(function (value) {
        if (node._cxaiDraftSavePromise === promise) node._cxaiDraftSavePromise = null;
        return value;
    }, function (error) {
        if (node._cxaiDraftSavePromise === promise) node._cxaiDraftSavePromise = null;
        throw error;
    });
}


function cxai_getExamPreviewDelay() {
    let base = (cxaiCfg && cxaiCfg.time) ? cxaiCfg.time : 2500
    return base + Math.floor(Math.random() * 1500)
}


function cxai_getExamPreviewType($timu) {
    var node = $timu && $timu[0];
    var typeName = $timu.attr('typename') || '';
    var direct = ['qtype', 'data-qtype', 'answertype'].map(function (key) { return $timu.attr(key); });
    if (node && node.matches && node.matches('.TiMu')) {
        var chapterType = String($timu.attr('data') || '').trim();
        if (/^\d+$/.test(chapterType) && Number(chapterType) <= 30) direct.push(chapterType);
    }
    var qid = $timu.attr('data') || $timu.find('.questionId, input[name="questionId"]').first().val() || '';
    if (/^\d+$/.test(String(qid)) && node && node.ownerDocument) {
        ['type' + qid, 'answertype' + qid].forEach(function (name) {
            Array.from(node.ownerDocument.getElementsByName(name)).forEach(function (field) { direct.push(field.value); });
        });
    }
    for (var i = 0; i < direct.length; i++) {
        var value = String(direct[i] == null ? '' : direct[i]).trim();
        if (/^\d+$/.test(value) && Number(value) <= 6) return { type: Number(value), typeName: typeName || ('类型' + value) };
    }
    var parsed = cxai_readQuestionTypeLabel(typeName);
    if (parsed && parsed.type <= 6) return parsed;
    var labels = $timu.find('.colorShallow, .mark_name, .Py-m1-title, .Zy_TItle').toArray();
    for (var j = 0; j < labels.length; j++) {
        parsed = cxai_readQuestionTypeLabel(labels[j].textContent);
        if (parsed && parsed.type <= 6) return parsed;
    }
    var $opts = $timu.find('.answerBg .answer_p, .stem_answer .answer_p');
    if ($opts.length) {
        var hasCheckbox = $timu.find('.answerBg input[type="checkbox"], .stem_answer input[type="checkbox"]').length > 0;
        return { type: hasCheckbox ? 1 : 0, typeName: typeName || (hasCheckbox ? '多选题' : '单选题') };
    }
    var $textareas = $timu.find('textarea[name^="answerEditor"], .subEditor textarea');
    if ($textareas.length) return { type: 4, typeName: typeName || '简答题' };
    return { type: undefined, typeName: typeName || '未知' };
}

function cxai_doExamPreview(index, TiMuList) {
    if (cxai_isPaused()) {
        if (!_cxaiPauseMsgShown) { cxai_logger('⏸ 任务已暂停，5 秒后继续...', 'warn'); _cxaiPauseMsgShown = true; }
        setTimeout(function () { cxai_doExamPreview(index, TiMuList) }, 5000);
        return;
    }
    if (index >= TiMuList.length) {
        cxai_logger('整卷预览答题已完成，请人工核对后手动交卷', 'green')
        return
    }
    let $timu = $(TiMuList[index])
    // 复合大题（阅读理解/材料题）：先遍历子题
    let $subQuestions = $timu.find('.reading_answer')
    if ($subQuestions && $subQuestions.length > 0) {
        let parentQuestion = cxai_tidyQuestion($timu.find('.mark_name').html() || '')
        cxai_logger('检测到复合大题（含 ' + $subQuestions.length + ' 个子题），开始处理子题', 'blue')
        cxai_processSubQuestions(0, $subQuestions, parentQuestion, function () { return cxai_getExamPreviewDelay() }, function (allAnswered) {
            if (!allAnswered) { cxai_logger('大题仍有未完成子题，已停在当前题，请手动核对', 'red'); return; }
            Promise.resolve().then(function () { return cxai_saveExamPreviewQuestion($timu); }).then(function () {
                cxai_doExamPreview(index + 1, TiMuList);
            }).catch(function (error) { cxai_markQuestionFailed(error && error.message || '大题保存未确认，已停止自动翻题'); });
        })
        return
    }
    let typeInfo = cxai_getExamPreviewType($timu)
    let _type = typeInfo.type
    let typeName = typeInfo.typeName
    let _questionFull = $timu.find('.mark_name').html() || ''
    let _question = cxai_tidyQuestion(_questionFull).replace(/^[(].*?[)]/, '').trim()
    let _a = []
    let _answerTmpArr, _textareaList
    let alreadyAnswered = 0
    let prefix = '第' + (index + 1) + '题: '

    var previewAdvancePending = false;
    var previewNode = $timu && $timu[0], previewHref = typeof location !== 'undefined' ? String(location.href) : '';
    var previewContextMeta;
    function previewContextCurrent() {
        return !(previewNode && previewNode.isConnected === false ||
            typeof location !== 'undefined' && String(location.href) !== previewHref ||
            previewContextMeta !== undefined && typeof cxai_currentQuestionMeta !== 'undefined' && cxai_currentQuestionMeta !== previewContextMeta);
    }
    function advancePreviewWhenCurrent() {
        if (!previewContextCurrent()) { cxai_logger(prefix + '题目页面已变化，未继续推进旧题', 'orange'); return; }
        if (cxai_isPaused()) { setTimeout(advancePreviewWhenCurrent, 300); return; }
        cxai_doExamPreview(index + 1, TiMuList);
    }
    function nextSoon(answered) {
        if (previewAdvancePending) return;
        previewAdvancePending = true;
        if (typeof cxai_currentQuestionMeta !== 'undefined') previewContextMeta = cxai_currentQuestionMeta;
        if (answered === false) {
            if (typeof cxai_markQuestionFailed === 'function') cxai_markQuestionFailed();
            cxai_logger(prefix + '本题未完成，已停留当前题，请核对后继续', 'orange');
            return;
        }
        // 旧编辑器写入仍通过定时器进行，保存必须晚于最后一个输入区写入。
        var writeDelay = 500 + $timu.find('textarea').length * 200;
        function saveWhenResumed() {
            if (!previewContextCurrent()) { cxai_logger(prefix + '题目页面已变化，未保存或推进旧题', 'orange'); return; }
            if (cxai_isPaused()) { setTimeout(saveWhenResumed, 500); return; }
            cxai_saveExamPreviewQuestion($timu).then(function () {
                if (!previewContextCurrent()) { cxai_logger(prefix + '题目页面已变化，未继续推进旧题', 'orange'); return; }
                if (typeof cxai_answerStage === 'function') cxai_answerStage('saved', '页面已确认草稿保存', previewContextMeta);
                cxai_logger(prefix + '本题草稿保存已确认', 'green');
                setTimeout(advancePreviewWhenCurrent, 30);
            }).catch(function (error) {
                if (typeof cxai_markQuestionFailed === 'function') cxai_markQuestionFailed();
                cxai_logger(prefix + (error && error.message || '本题保存未确认') + '；已停留当前题，请手动核对保存状态', 'red');
            });
        }
        setTimeout(saveWhenResumed, Math.max(cxai_getExamPreviewDelay(), writeDelay));
    }
    function nextFast() {
        if (typeof cxai_currentQuestionMeta !== 'undefined') previewContextMeta = cxai_currentQuestionMeta;
        if (typeof cxai_answerStage === 'function') cxai_answerStage('skipped', '保留已有作答', previewContextMeta);
        setTimeout(advancePreviewWhenCurrent, 30);
    }

    if (cxai_handleAdvancedQuestion($timu, { index: index, total: TiMuList.length, typeName: typeName, question: _question }, function (ok) { nextSoon(ok !== false); })) return;

    cxai_trackQuestion({ index: index, total: TiMuList.length, typeName: typeName, questionText: _question }, $timu[0]);

    if (_type === undefined) {
        cxai_logger(prefix + '无法识别题型(' + typeName + ')，跳过此题', 'red')
        return nextSoon(false)
    }

    switch (_type) {
        case 0:
        case 1:
        case 3: {
            var $previewOptions = $timu.find('.answerBg .answer_p');
            if (!$previewOptions.length) $previewOptions = $timu.find('.stem_answer .answer_p');
            if (!$previewOptions.length) { cxai_markQuestionFailed(prefix + '未找到选项，请手动核对'); return nextSoon(false); }
            if (!cxai_isRedoMode() && $previewOptions.toArray().some(cxai_subOptionSelected)) {
                cxai_logger(prefix + '已作答，跳过', 'green');
                return nextFast();
            }
            var previewTexts = $previewOptions.map(function () { return cxai_tidyStr($(this).html()) || $(this).text().replace(/^[A-Z]\s*(?:[.、．:：)]\s*|\s+)/, '').trim(); }).get();
            var choicePrompt = cxai_buildPrompt({
                type: _type === 0 ? '单选题' : _type === 1 ? '多选题' : '判断题',
                question: _question, options: previewTexts,
                answer_format: _type === 1 ? '只回答正确选项的大写字母，用|分隔' : _type === 3 ? '只回答正确或错误' : '只回答一个选项字母或选项全文'
            });
            cxai_getAnswer(_type, choicePrompt).then(async function (answer) {
                var indexes;
                if (_type === 3) {
                    var judge = cxai_parseJudgeAnswer(answer);
                    var judgeIndex = judge === null ? -1 : cxai_findJudgeOptionIndex(previewTexts, judge === 'true');
                    indexes = judgeIndex < 0 ? [] : [judgeIndex];
                } else indexes = _type === 1 ? cxaiFindMultipleIndices(previewTexts, answer) : [cxaiFindAnswerIndex(previewTexts, answer)];
                await cxai_applyChoiceIndexes($previewOptions, indexes, _type === 1);
                if (localStorage.getItem('cxaiSetting.alterTitle') === 'true') {
                    $timu.find('.mark_name').append($('<p></p>').css('color', 'green').text('📖 ' + cxaiGetDisplayAnswer(answer, previewTexts)));
                }
                cxai_logger(prefix + '选项写入已核对', 'green');
                nextSoon();
            }).catch(function (error) {
                if (error && error._paused) { setTimeout(function () { cxai_doExamPreview(index, TiMuList); }, 5000); return; }
                cxai_markQuestionFailed(error && error.message || prefix + '选项未完成，请手动核对');
                nextSoon(false);
            });
            return;
        }
        case 2: {
            var $previewBlanks = $timu.find('textarea[name^="answerEditor"]');
            if (!$previewBlanks.length) $previewBlanks = $timu.find('.subEditor textarea');
            if (!$previewBlanks.length) { cxai_markQuestionFailed(prefix + '未找到填空文本框，请手动核对'); return nextSoon(false); }
            if (!cxai_isRedoMode() && cxai_fillFieldsComplete($previewBlanks)) {
                cxai_logger(prefix + '所有空均已作答，跳过', 'green');
                return nextFast();
            }
            var fillPrompt = cxai_buildPrompt({ type: '填空题', question: _question, blank_count: $previewBlanks.length });
            cxai_getAnswer(_type, fillPrompt).then(async function (answer) {
                await cxai_writeFillAnswers(answer, $previewBlanks);
                cxai_logger(prefix + '填空写入已核对', 'green');
                nextSoon();
            }).catch(function (error) {
                if (error && error._paused) { setTimeout(function () { cxai_doExamPreview(index, TiMuList); }, 5000); return; }
                cxai_markQuestionFailed(error && error.message || prefix + '填空未完成，请手动核对');
                nextSoon(false);
            });
            return;
        }
        case 4:
        case 5:
        case 6: {
            var $previewText = cxai_findAnswerTextareas($timu);
            if (!$previewText.length) { cxai_markQuestionFailed(prefix + '未找到答题文本框，请手动核对'); return nextSoon(false); }
            if (!cxai_isRedoMode() && cxai_fillFieldsComplete($previewText)) {
                cxai_logger(prefix + '所有答题区域均已作答，跳过', 'green');
                return nextFast();
            }
            var textFormat = _type === 5 ? '根据题目要求完整写作，保留段落' : _type === 6 ? '按题目要求完整翻译，保留段落' : '完整回答题目要求，保留必要的步骤';
            if ($previewText.length > 1) textFormat += '；按输入区域顺序返回恰好' + $previewText.length + '项的JSON字符串数组';
            var textPrompt = cxai_buildPrompt({ type: typeName || '简答题', question: _question, answer_format: textFormat });
            cxai_getAnswer(_type, textPrompt).then(async function (answer) {
                await cxai_writeFillAnswers($previewText.length === 1 ? [String(answer)] : answer, $previewText);
                cxai_logger(prefix + '文本答案写入已核对', 'green');
                nextSoon();
            }).catch(function (error) {
                if (error && error._paused) { setTimeout(function () { cxai_doExamPreview(index, TiMuList); }, 5000); return; }
                cxai_markQuestionFailed(error && error.message || prefix + '文本答案未完成，请手动核对');
                nextSoon(false);
            });
            return;
        }
        default: {
            cxai_markQuestionFailed(prefix + '无法处理此题型：' + typeName + '，请手动核对');
            nextSoon(false);
        }
    }
}


// ==================================
//  大学搜题酱 QR 登录模块（严格按原扩展 requestByContext 格式）
// ==================================

// 签名生成：参数按 key 排序拼接值 + 密钥，MD5 得到 fkey
function cxai_dxsGenSignature(params) {
    params.appId = 'collegepcpi';
    params.vcname = '1.16.6';
    params.os = navigator.platform || 'win';
    params.ftime = Math.floor(Date.now() / 1000);
    var sortedKeys = Object.keys(params).sort(function(a, b) {
        return new Intl.Collator().compare(a, b);
    });
    var signStr = sortedKeys.map(function(k) { return String(params[k]); }).join('') + 'MI#!01LVXHG2de!A';
    params.fkey = md5(signStr);
    return params;
}

// 构建表单编码请求体（与 qs.stringify 行为一致）
function cxai_dxsBuildFormBody(params) {
    var parts = [];
    for (var key in params) {
        if (params.hasOwnProperty(key)) {
            parts.push(encodeURIComponent(key) + '=' + encodeURIComponent(String(params[key])));
        }
    }
    return parts.join('&');
}

function cxai_dxsLogin() {
    var btn = document.getElementById('cxai-dxs-login-btn');
    var qrArea = document.getElementById('cxai-dxs-qr-area');
    var qrImg = document.getElementById('cxai-dxs-qr-img');
    var status = document.getElementById('cxai-dxs-login-status');
    var okArea = document.getElementById('cxai-dxs-login-ok');
    
    if (!btn) return;
    
    btn.disabled = true;
    btn.textContent = '正在生成二维码...';
    
    // 1. 生成 UUID
    GM_xmlhttpRequest({
        method: 'POST',
        url: 'https://passport.daxuesoutijiang.com/session/pc/qrlogingenid',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        data: cxai_dxsBuildFormBody(cxai_dxsGenSignature({})),
        timeout: 10000,
        onload: function(r) {
            try {
                var res = JSON.parse(r.responseText);
                if (res.errNo !== 0 || !res.data || !res.data.uuid) {
                    throw new Error(res.errstr || '获取二维码失败');
                }
                var uuid = res.data.uuid;
                
                // 2. 显示二维码（用第三方 API 生成）
                qrArea.style.display = 'flex';
                okArea.style.display = 'none';
                // 二维码内容：大学搜题酱扫码登录 URL
                var qrData = 'https://www.daxuesoutijiang.com/session/pc/qrlogin?uuid=' + uuid;
                var qrApiUrl = 'https://api.qrserver.com/v1/create-qr-code/?size=200x200&data=' + encodeURIComponent(qrData);
                qrImg.src = qrApiUrl;
                // 如果二维码图片加载失败，显示文本链接
                var _doc = (typeof top !== 'undefined' && top.document) ? top.document : document;
                var fallback = _doc.getElementById('cxai-dxs-qr-fallback');
                var qrLink = _doc.getElementById('cxai-dxs-qr-link');
                if (fallback && qrLink) {
                    qrLink.href = qrData;
                    qrLink.textContent = qrData;
                }
                qrImg.onerror = function() {
                    qrImg.style.display = 'none';
                    if (fallback) fallback.style.display = 'block';
                };
                qrImg.onload = function() {
                    qrImg.style.display = 'block';
                    if (fallback) fallback.style.display = 'none';
                };
                status.textContent = '等待扫码...';
                status.style.color = '#f60';
                btn.textContent = '登录中...';
                
                // 3. 轮询登录状态
                cxai_dxsPollLogin(uuid);
            } catch(e) {
                btn.disabled = false;
                btn.textContent = '扫码登录';
                cxai_logger('⚠️ 大学搜题酱登录失败: ' + e.message, 'red');
            }
        },
        onerror: function() {
            btn.disabled = false;
            btn.textContent = '扫码登录';
            cxai_logger('⚠️ 大学搜题酱登录网络错误', 'red');
        }
    });
}

function cxai_dxsPollLogin(uuid) {
    var btn = document.getElementById('cxai-dxs-login-btn');
    var status = document.getElementById('cxai-dxs-login-status');
    var okArea = document.getElementById('cxai-dxs-login-ok');
    var qrArea = document.getElementById('cxai-dxs-qr-area');
    
    var pollCount = 0;
    var maxPoll = 60; // 最多轮询 60 次，每次 2 秒，共 2 分钟
    
    function poll() {
        if (pollCount >= maxPoll) {
            _dxsResetLoginUI();
            if (status) {
                status.textContent = '登录超时，请重试';
                status.style.color = '#f60';
            }
            return;
        }
        
        pollCount++;
        var pollBody = cxai_dxsBuildFormBody(cxai_dxsGenSignature({ uuid: uuid }));
        
        GM_xmlhttpRequest({
            method: 'POST',
            url: 'https://passport.daxuesoutijiang.com/session/pc/qrlogin',
            headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
            data: pollBody,
            timeout: 10000,
            onload: function(r) {
                try {
                    var res = JSON.parse(r.responseText);
                    if (res.errNo === 0) {
                        // 登录成功
                        _dxsSetLoggedInUI();
                        
                        // 提取并保存 Cookie
                        cxai_dxsSaveCookie(r);
                        cxai_logger('✅ 大学搜题酱登录成功', 'green');
                        return;
                    } else if (res.errNo === 860019) {
                        // 等待扫码
                        if (status) status.textContent = '等待扫码... (' + pollCount + ')';
                    } else {
                        if (status) status.textContent = '登录失败: ' + (res.errstr || '未知错误');
                        if (status) status.style.color = '#f60';
                        if (btn) {
                            btn.disabled = false;
                            btn.textContent = '扫码登录';
                        }
                        cxai_logger('⚠️ 大学搜题酱登录失败: ' + (res.errstr || 'errNo=' + res.errNo), 'red');
                        return;
                    }
                } catch(e) {
                    status.textContent = '状态检查失败，重试中...';
                }
                
                // 继续轮询
                setTimeout(poll, 2000);
            },
            onerror: function() {
                setTimeout(poll, 2000);
            }
        });
    }
    
    poll();
}

function cxai_dxsSaveCookie(xhr) {
    // 从响应头中提取 Set-Cookie
    var headers = xhr.responseHeaders || '';
    var cookieLines = [];
    var lines = headers.split('\n');
    for (var i = 0; i < lines.length; i++) {
        if (lines[i].toLowerCase().indexOf('set-cookie') === 0) {
            cookieLines.push(lines[i]);
        }
    }
    
    if (cookieLines.length > 0) {
        // 解析 Cookie 名称和值
        var cookies = [];
        for (var j = 0; j < cookieLines.length; j++) {
            var parts = cookieLines[j].split(':')[1].trim().split(';')[0].trim();
            if (parts) {
                cookies.push(parts);
            }
        }
        
        if (cookies.length > 0) {
            var cookieStr = cookies.join('; ');
            var cookieDomains = JSON.stringify(['.daxuesoutijiang.com', 'www.daxuesoutijiang.com', 'passport.daxuesoutijiang.com']);
            localStorage.setItem('cxaiSetting.dxsCookie', cookieStr);
            localStorage.setItem('cxaiSetting.dxsCookieDomains', cookieDomains);
            cxai_logger('大学搜题酱 Cookie 已保存（' + cookies.length + ' 个）', 'gray');
        }
    }
}

function cxai_dxsGetCookie() {
    return localStorage.getItem('cxaiSetting.dxsCookie') || '';
}

function cxai_dxsIsLoggedIn() {
    return Boolean(cxai_dxsGetCookie());
}

function cxai_dxsLogout() {
    // 清除大学搜题酱登录态（top.localStorage + 当前 localStorage）
    try {
        if (top && top.localStorage) {
            top.localStorage.removeItem('cxaiSetting.dxsCookie');
            top.localStorage.removeItem('cxaiSetting.dxsCookieDomains');
        }
    } catch (_) { console.warn("[AI智脑Pro] 异常:", _.message); }
    try {
        localStorage.removeItem('cxaiSetting.dxsCookie');
        localStorage.removeItem('cxaiSetting.dxsCookieDomains');
    } catch (_) { console.warn("[AI智脑Pro] 异常:", _.message); }
    _dxsResetLoginUI();
    cxai_logger('大学搜题酱已退出登录', 'gray');
}

function _dxsResetLoginUI() {
    try {
        var btn = (top && top.document) ? top.document.getElementById('cxai-dxs-login-btn') : document.getElementById('cxai-dxs-login-btn');
        var status = (top && top.document) ? top.document.getElementById('cxai-dxs-login-status') : document.getElementById('cxai-dxs-login-status');
        var qrArea = (top && top.document) ? top.document.getElementById('cxai-dxs-qr-area') : document.getElementById('cxai-dxs-qr-area');
        var okArea = (top && top.document) ? top.document.getElementById('cxai-dxs-login-ok') : document.getElementById('cxai-dxs-login-ok');
        if (btn) {
            btn.disabled = false;
            btn.textContent = '扫码登录';
            btn.title = '';
        }
        if (status) {
            status.textContent = '等待扫码...';
            status.style.color = '#f60';
        }
        if (qrArea) qrArea.style.display = 'none';
        if (okArea) okArea.style.display = 'none';
    } catch (_) { console.warn("[AI智脑Pro] 异常:", _.message); }
}

function _dxsSetLoggedInUI() {
    try {
        var btn = (top && top.document) ? top.document.getElementById('cxai-dxs-login-btn') : document.getElementById('cxai-dxs-login-btn');
        var status = (top && top.document) ? top.document.getElementById('cxai-dxs-login-status') : document.getElementById('cxai-dxs-login-status');
        var qrArea = (top && top.document) ? top.document.getElementById('cxai-dxs-qr-area') : document.getElementById('cxai-dxs-qr-area');
        var okArea = (top && top.document) ? top.document.getElementById('cxai-dxs-login-ok') : document.getElementById('cxai-dxs-login-ok');
        if (btn) {
            btn.textContent = '已登录';
            // 保持可交互以便双击退出/重新登录，单击会提示
            btn.disabled = false;
            btn.title = '双击退出登录/重新扫码';
        }
        if (status) {
            status.textContent = '登录成功！';
            status.style.color = '#0f0';
        }
        if (qrArea) qrArea.style.display = 'none';
        if (okArea) okArea.style.display = 'block';
    } catch (_) { console.warn("[AI智脑Pro] 异常:", _.message); }
}


// 构造结构化提示词，使 AI 能更精确地理解题目并回答。
// 入参 opts:
//   - type:          题型(如 单选题/多选题/判断题/填空题/简答题/写作题/翻译题)
//   - question:      题干
//   - options:       选项数组(可选)
//   - answer_format: 答案格式说明(可选,如 "用'|'分割多个答案"、"只回答正确或错误")
// 返回 { payload, display }:
//   - payload: 发送给 AI 的 JSON 字符串(更精确,便于 AI 解析)
//   - display: 用于用户日志展示的简洁文本(仅含题干与选项,不含题型/答案格式等元信息)
// ═══════════════════════════════════════════════════════════════════════════════
//  § 11. AI 答题引擎
//  Prompt 构建、题库查询、第三方 API、答案质量判断、cxai_getAnswer 主入口
// ═══════════════════════════════════════════════════════════════════════════════

function cxai_buildPrompt(opts) {
    opts = opts || {};
    var q = opts.question != null ? String(opts.question) : '';
    var payloadObj = {};
    var type = opts.type == null ? '' : String(opts.type);
    if (type) payloadObj.type = type;
    var format = opts.answer_format == null ? '' : String(opts.answer_format);
    if (/填空/.test(type)) {
        format = '按所有空的原顺序返回 JSON 字符串数组；一个空也返回单元素数组。不要解释、不要复制答案凑数，每项保留原有标点。';
    }
    if (format) payloadObj.answer_format = format;
    if (Number.isInteger(opts.blank_count) && opts.blank_count > 0) {
        payloadObj.blank_count = opts.blank_count;
        payloadObj.answer_format = (payloadObj.answer_format || '') + ' 必须恰好返回 ' + opts.blank_count + ' 项。';
    }
    if (opts.preserveWhitespace === true) payloadObj.preserve_whitespace = true;
    payloadObj.question = q;
    if (Array.isArray(opts.options) && opts.options.length > 0) {
        payloadObj.options = opts.options.map(function (s) { return String(s == null ? '' : s).trim(); });
    }
    var display = q;
    if (payloadObj.options && payloadObj.options.length) display += '\n' + payloadObj.options.join(' | ');
    return { payload: JSON.stringify(payloadObj, null, 2), display: display, preserveWhitespace: opts.preserveWhitespace === true };
}



function cxaiQueryThirdPartyApi(questionText, options, type, scope) {
    console.log('[AI智脑Pro] cxaiQueryThirdPartyApi 被调用，题目:', questionText.slice(0, 50));
    return new Promise(function (resolve) {
        // 题库各自独立开关，实时读取 localStorage
        var icodefOn = localStorage.getItem('cxaiSetting.icodefEnabled') === 'true';
        var n1On = localStorage.getItem('cxaiSetting.n1Enabled') === 'true';
        var dxsOn = localStorage.getItem('cxaiSetting.dxsEnabled') === 'true';
        console.log('[题库开关] icodef=' + icodefOn + ' N1=' + n1On + ' 大学搜题酱=' + dxsOn);
        if (!icodefOn && !n1On && !dxsOn) {
            // 题库全部关闭时立即跳过，确保下一题立即生效
            console.log('[AI智脑Pro] 题库全部关闭，返回 null');
            return resolve(null);
        }

        // icodef.com 兜底题库（格式化类型码）
        var _icodefTypeMap = { 0: '0', 1: '1', 2: '2', 3: '3' };
        var pending = new Set(), open = true, bankTimer = null, n1Delay = null;
        var bankHandle = { abort: function () { finish(null); } };
        function active() { return open && (!scope || scope.active()); }
        function finish(value) {
            if (!open) return;
            open = false;
            clearTimeout(bankTimer);
            clearTimeout(n1Delay);
            if (scope) scope.release(bankHandle);
            pending.forEach(function (cancel) { cancel(); });
            pending.clear();
            resolve(value);
        }
        function dispatch(options, onCancel) {
            if (!active()) { if (onCancel) onCancel(); return; }
            var handle, finished = false, wrapped = Object.assign({}, options);
            function close() {
                if (finished) return false;
                finished = true;
                pending.delete(cancel);
                return true;
            }
            function cancel() {
                if (!close()) return;
                if (handle && typeof handle.abort === 'function') { try { handle.abort(); } catch (_) {} }
                if (onCancel) onCancel();
            }
            ['onload', 'onerror', 'ontimeout', 'onabort'].forEach(function (event) {
                wrapped[event] = function (result) {
                    if (!close()) return;
                    if (!active()) { if (onCancel) onCancel(); return; }
                    var callback = options[event] || (event === 'onabort' && options.onerror);
                    if (callback) callback(result);
                };
            });
            pending.add(cancel);
            try { handle = GM_xmlhttpRequest(wrapped); }
            catch (error) { wrapped.onerror(error); }
        }
        if (scope) scope.track(bankHandle);
        if (!active()) { finish(null); return; }
        bankTimer = setTimeout(function () {
            console.warn('[AI智脑Pro] 题库达到总时限，取消未完成查询');
            finish(null);
        }, 45000);

        function _requestIcodefDirect(callback) {
            if (!active()) return;
            if (!icodefOn) {
                return callback(null);
            }
            var icodefType = _icodefTypeMap[type] || '';
            if (!icodefType) {
                return callback(null);
            }
            var icodefParam = 'question=' + encodeURIComponent(questionText) + '&type=' + icodefType;
            dispatch({
                method: 'POST',
                url: 'https://cx.icodef.com/wyn-nb?v=4',
                headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
                data: icodefParam,
                timeout: 8000,
                onload: function (r) {
                    try {
                        var res = JSON.parse(r.responseText);
                        var answers = null;
                        if (res.data && typeof res.data === 'string' && res.data.trim()) {
                            answers = [res.data.trim()];
                        } else if (res.answer && typeof res.answer === 'string' && res.answer.trim()) {
                            answers = [res.answer.trim()];
                        } else if (res.result && Array.isArray(res.result) && res.result.length > 0) {
                            answers = res.result;
                        } else if (Array.isArray(res) && res.length > 0) {
                            answers = res;
                        }
                        if (answers && answers.length > 0) {
                            console.log('[题库命中] icodef.com 命中答案:', JSON.stringify(answers).slice(0, 200));
                            answers.__source = 'icodef';
                            return callback(answers);
                        }
                    } catch (e) { /* 解析失败静默 */ }
                    callback(null);
                },
                onerror: function () { callback(null); },
                ontimeout: function () { callback(null); }
            });
        }

        // 串行执行题库：icodef → N1 → 大学搜题酱，避免并发混乱
        // 1. icodef（免费兜底）
        function _tryIcodef() {
            if (!active()) return;
            if (!icodefOn) { console.log('[AI智脑Pro] icodef 关闭，跳过'); _tryN1(); return; }
            console.log('[AI智脑Pro] 开始请求 icodef 题库');
            _requestIcodefDirect(function(icodefAnswers) {
                if (icodefAnswers) {
                    console.log('[AI智脑Pro] icodef 返回答案:', JSON.stringify(icodefAnswers).slice(0, 200));
                    // 验证答案能否匹配到选项，匹配不上则继续尝试下一个题库
                    var _bankProcessed = cxaiProcessBankAnswer(icodefAnswers, options, type, questionText);
                    if (_bankProcessed !== null && _bankProcessed !== undefined) {
                        console.log('[AI智脑Pro] icodef 答案匹配成功，processed:', _bankProcessed);
                        // 把已验证的匹配结果直接带出去，外层不再重复跑一遍匹配
                        return finish({ __bankProcessed: true, result: _bankProcessed, source: 'icodef' });
                    }
                    console.log('[AI智脑Pro题库降级] icodef 命中但匹配失败，降级到 N1');
                } else {
                    console.log('[AI智脑Pro] icodef 无答案，降级到 N1');
                }
                _tryN1();
            });
        }

        // 2. N1（需要 API Key，高质量）
        function _tryN1() {
            if (!active()) return;
            if (!n1On) { console.log('[AI智脑Pro] N1搜题关闭，跳过'); _tryDxs(); return; }
            console.log('[AI智脑Pro] 开始请求 N1搜题');
            n1Delay = setTimeout(function() {
                n1Delay = null;
                if (!active()) return;
                cxaiQueryN1Tiku(questionText, options, type, dispatch).then(function(n1Answers) {
                    if (!active()) return;
                    console.log('[AI智脑Pro] N1搜题返回:', JSON.stringify(n1Answers).slice(0, 200));
                    if (n1Answers && n1Answers.length > 0) {
                        console.log('[AI智脑Pro题库] N1搜题命中答案:', JSON.stringify(n1Answers).slice(0, 200));
                        var n1Processed = cxaiProcessN1Answer(n1Answers, options, type);
                        if (n1Processed !== null && n1Processed !== undefined) {
                            console.log('[AI智脑Pro题库] N1搜题已匹配，processed=' + JSON.stringify(n1Processed) + '，准备 resolve');
                            finish({ __n1Processed: true, result: n1Processed });
                        } else {
                            console.log('[AI智脑Pro题库降级] N1 命中但匹配失败，降级到大学搜题酱');
                            _tryDxs();
                        }
                    } else {
                        console.log('[AI智脑Pro题库未命中] N1搜题无答案，降级到大学搜题酱');
                        _tryDxs();
                    }
                }).catch(function(e) {
                    if (!active()) return;
                    console.log('[AI智脑Pro题库异常] N1搜题请求异常:', e.message);
                    _tryDxs();
                });
            }, 500);
        }
        // 4. 大学搜题酱（完整搬运官方接口：图片搜题/文字搜题/题目解答/书本答案）
        // 严格按照原扩展 requestByContext 格式：FILE=FormData, POST=x-www-form-urlencoded, 无需签名
        function _tryDxs() {
            if (!active()) return;
            if (!dxsOn) { finish(null); return; }

            // 检查登录态
            var dxsCookie = cxai_dxsGetCookie();
            var dxsLoggedIn = cxai_dxsIsLoggedIn();

            if (!dxsLoggedIn) {
                console.log('[题库跳过] 大学搜题酱 未登录，请点击侧边栏"扫码登录"');
                cxai_logger('⚠️ 大学搜题酱未登录，请点击侧边栏"扫码登录"', 'orange');
                return finish(null);
            }
            
            console.log('[题库请求] 使用大学搜题酱题库（已登录）');
            
            // 基础参数（所有请求必带）
            var dxsBase = {
                appId: 'collegepcpi',
                vcname: '1.16.6',
                os: navigator.platform || 'win',
                t: Date.now()
            };
            
            // vc = 版本号去掉小数点转数字，如 "1.16.6" → 1166
            var dxsVc = Number('1.16.6'.split('.').join('')) || 1166;
            
            // 题型映射：单选题=1, 多选题=2, 判断题=3, 填空题=4, 简答题=5
            var _dxsTypeMap = { 0: '1', 1: '2', 3: '3', 2: '4', 4: '5' };
            var dxsType = _dxsTypeMap[type] || '1';
            
            // 准备请求头，手动携带 Cookie
            var dxsHeaders = {
                'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
                'Accept': 'application/json, text/plain, */*',
                'Accept-Language': 'zh-CN,zh;q=0.9,en;q=0.8',
                'Origin': 'https://www.daxuesoutijiang.com',
                'Referer': 'https://www.daxuesoutijiang.com/',
                'X-Requested-With': 'XMLHttpRequest'
            };
            if (dxsCookie) {
                dxsHeaders['Cookie'] = dxsCookie;
            }
            
            // 构建题目解答请求（FILE method → FormData）
            // 原扩展: method:"FILE", body = FormData{...base, ...params, ...body, vc}
            function buildSolveFormData() {
                var form = new FormData();
                var body = {
                    questionText: questionText,
                    options: options ? JSON.stringify(options) : '[]',
                    questionType: dxsType,
                    questionFrom: 'chaoxing',
                    historyResult: '',
                    question: questionText
                };
                // 按原扩展逻辑：合并 base + body + vc
                var merged = Object.assign({}, dxsBase, body, { vc: dxsVc });
                Object.keys(merged).forEach(function(k) {
                    form.append(k, String(merged[k]));
                });
                return form;
            }
            
            // 构建图片搜题请求（FILE method → FormData）
            // 原扩展: PicSearch = "/dxtools/pc/picsearch", method:"FILE"
            function buildPicSearchFormData(imageBase64) {
                var form = new FormData();
                // 提取 base64 dataURL 的 mime 和 data
                var mimeMatch = imageBase64.match(/^data:([^;]+);base64,/);
                var mime = mimeMatch ? mimeMatch[1] : 'image/png';
                var base64Data = imageBase64.replace(/^data:[^;]+;base64,/, '');
                
                // 构建二进制 Blob
                var binary = atob(base64Data);
                var bytes = new Uint8Array(binary.length);
                for (var i = 0; i < binary.length; i++) {
                    bytes[i] = binary.charCodeAt(i);
                }
                var blob = new Blob([bytes], { type: mime });
                
                // 合并参数
                var merged = Object.assign({}, dxsBase, {
                    questionImage: blob,
                    picMD5: md5(base64Data),
                    questionFrom: 'chaoxing'
                }, { vc: dxsVc });
                
                form.append('questionImage', blob, 'question.png');
                form.append('picMD5', String(merged.picMD5));
                form.append('questionFrom', String(merged.questionFrom));
                form.append('appId', String(merged.appId));
                form.append('vcname', String(merged.vcname));
                form.append('os', String(merged.os));
                form.append('vc', String(merged.vc));
                
                return form;
            }
            
            // 构建文字搜题请求（FILE method → FormData）
            function buildWholeSearchFormData() {
                var form = new FormData();
                var body = {
                    questionText: questionText,
                    questionFrom: 'chaoxing'
                };
                var merged = Object.assign({}, dxsBase, body, { vc: dxsVc });
                Object.keys(merged).forEach(function(k) {
                    form.append(k, String(merged[k]));
                });
                return form;
            }
            
            // 构建书本答案请求（POST method → URL 编码字符串）
            function buildBookAnswerBody(bookId, question) {
                var body = {
                    bookId: bookId,
                    question: question || questionText
                };
                var merged = Object.assign({}, dxsBase, body, { vc: dxsVc });
                var parts = [];
                Object.keys(merged).forEach(function(k) {
                    parts.push(encodeURIComponent(k) + '=' + encodeURIComponent(String(merged[k])));
                });
                return parts.join('&');
            }
            
            // 发送请求（统一封装）
            function dxsRequest(url, method, data, isFile) {
                return new Promise(function(resolve, reject) {
                    var headers = Object.assign({}, dxsHeaders);
                    
                    // FormData 请求：让浏览器自动设置 Content-Type（含 boundary），避免服务端解析失败触发反作弊
                    if (!isFile) {
                        headers['Content-Type'] = 'application/x-www-form-urlencoded; charset=utf-8';
                    }
                    
                    dispatch({
                        method: method,
                        url: url,
                        headers: headers,
                        data: data,
                        timeout: 15000,
                        withCredentials: true,
                        onload: function(r) {
                            try {
                                var res = JSON.parse(r.responseText);

                                // 登录态校验
                                if (res.errNo === 3 || res.errstr === '登录过期，请重新登录') {
                                    console.log('[题库跳过] 大学搜题酱 Cookie 过期');
                                    cxai_logger('⚠️ 大学搜题酱登录过期，请重新扫码登录', 'orange');
                                    // 注意：不自动清除 Cookie，避免用户每次都被迫重新登录
                                    // 更新 UI 提示用户
                                    _dxsResetLoginUI();
                                    return resolve(null);
                                }

                                // 反作弊拦截
                                if (res.errNo === 410004 || res.errstr === '命中反作弊') {
                                    console.log('[题库跳过] 大学搜题酱 反作弊拦截');
                                    cxai_logger('⚠️ 大学搜题酱触发反作弊，请稍后再试', 'orange');
                                    return resolve(null);
                                }

                                if (res.errNo === 0 && res.data) {
                                    return resolve(res.data);
                                } else {
                                    console.log('[题库未命中] 大学搜题酱:', JSON.stringify(res).slice(0, 200));
                                    return resolve(null);
                                }
                            } catch(e) {
                                console.log('[题库失败] 大学搜题酱 解析响应失败:', e.message);
                                return resolve(null);
                            }
                        },
                        onerror: function() {
                            console.log('[题库失败] 大学搜题酱 网络错误');
                            return resolve(null);
                        },
                        ontimeout: function() {
                            console.log('[题库失败] 大学搜题酱 超时');
                            return resolve(null);
                        }
                    }, function () { resolve(null); });
                });
            }
            
            // 优先尝试题目解答接口（最精准）
            console.log('[AI智脑Pro] 开始请求大学搜题酱题目解答接口');
            dxsRequest(
                'https://www.daxuesoutijiang.com/dxai/submit/exercise/solve',
                'POST',
                buildSolveFormData(),
                true
            ).then(function(data) {
                if (!active()) return;
                console.log('[AI智脑Pro] 大学搜题酱题目解答返回:', data ? JSON.stringify(data).slice(0, 200) : 'null');
                if (data) {
                    var answers = null;
                    // 解析题目解答响应
                    if (data.option && typeof data.option === 'string' && data.option.trim()) {
                        answers = [data.option.trim()];
                    } else if (data.historyResult && typeof data.historyResult === 'string') {
                        try {
                            var histArr = JSON.parse(data.historyResult);
                            if (Array.isArray(histArr) && histArr.length > 0 && histArr[0].fullAnswer) {
                                answers = [String(histArr[0].fullAnswer).trim()];
                            }
                        } catch (e) { console.warn("[AI智脑Pro] 异常:", e.message); }
                    } else if (data.answer && typeof data.answer === 'string' && data.answer.trim()) {
                        answers = [data.answer.trim()];
                    }
                    
                    if (answers && answers.length > 0) {
                        console.log('[题库命中] 大学搜题酱 题目解答:', JSON.stringify(answers).slice(0, 200));
                        // 命中后先验证能否匹配到选项，匹配失败则继续降级到文字搜题
                        var _solveProcessed = cxaiProcessBankAnswer(answers, options, type, questionText);
                        if (_solveProcessed !== null && _solveProcessed !== undefined) {
                            answers.__source = '大学搜题酱';
                            // 命中且匹配成功，resolve 已验证结果，终止降级链路
                            return finish({ __bankProcessed: true, result: _solveProcessed, source: '大学搜题酱' });
                        }
                        console.log('[题库降级] 大学搜题酱 题目解答命中但匹配失败，尝试文字搜题');
                    }
                }
                
                // 题目解答无结果，降级到文字搜题
                console.log('[题库降级] 大学搜题酱 题目解答无结果，尝试文字搜题');
                return dxsRequest(
                    'https://www.daxuesoutijiang.com/dxtools/pc/wholesearch',
                    'POST',
                    buildWholeSearchFormData(),
                    true
                ).then(function(data) {
                    if (!active()) return;
                    if (data) {
                        var answers = null;
                        if (data.answer) answers = [String(data.answer).trim()];
                        else if (data.option) answers = [String(data.option).trim()];
                        else if (data.historyResult) {
                            try {
                                var h = JSON.parse(data.historyResult);
                                if (h.length > 0) answers = [String(h[0].fullAnswer || h[0].answer).trim()];
                            } catch(e) { console.warn("[AI智脑Pro] 异常:", e.message); }
                        }
                        
                        if (answers && answers.length > 0) {
                            console.log('[题库命中] 大学搜题酱 文字搜题:', JSON.stringify(answers).slice(0, 200));
                            // 同样先验证匹配，匹配失败视为未命中（交给外层 AI 兜底）
                            var _searchProcessed = cxaiProcessBankAnswer(answers, options, type, questionText);
                            if (_searchProcessed !== null && _searchProcessed !== undefined) {
                                return finish({ __bankProcessed: true, result: _searchProcessed, source: '大学搜题酱' });
                            }
                            console.log('[题库未命中] 大学搜题酱 文字搜题命中但匹配失败');
                        }
                    }
                    
                    console.log('[题库未命中] 大学搜题酱 文字搜题无结果');
                    return finish(null);
            });
            }).catch(function(e) {
                if (!active()) return;
                console.warn('[AI智脑Pro] 大学搜题酱请求异常:', e.message);
                finish(null);
            });
        }

        // 启动题库查询链：icodef → N1 → 大学搜题酱
        _tryIcodef();
    })
}

function cxaiIsGarbageAnswer(s, isFromBank, answerType, optionTexts) {
    if (s == null) return true;
    var str = String(s).trim();
    if (str === '') return true;
    // 纯前缀无内容（如 "暂无答案"、"见解析"）— 前缀已在 _handleResponse 中剥离，这里兜底
    if (/^(有正确答案|正确答案|暂无答案|暂无|见解析|见答案|见详解|答案略|参考答案|详见解析|请查看解析)$/i.test(str)) return true;
    var meta = typeof cxai_currentQuestionMeta === 'object' && cxai_currentQuestionMeta || {};
    var isJudge = answerType === 3 || /判断|是非/.test(meta.typeName || '');
    var choices = Array.isArray(optionTexts) ? optionTexts : Array.isArray(meta.options) ? meta.options : [];
    // 题库的完整选项原文有明确语境，不应因包含“工作原理”等词而被误杀。
    if (!isJudge && choices.some(function (option) { return typeof cxai_choiceText === 'function' ? cxai_choiceText(option, true) === cxai_choiceText(str, true) : String(option).trim() === str; })) return false;
    var textAnswer = [2, 4, 5, 6, 7].indexOf(answerType) !== -1 || /填空|简答|论述|计算|写作|翻译|编程|材料/.test(meta.typeName || '');
    if (textAnswer && (/^[+\-]?(?:\d+(?:\.\d+)?|\.\d+)(?:[eE][+\-]?\d+)?$/.test(str) || /^(?:C\+\+|[CF]#)$/i.test(str))) return false;
    // 精确匹配（必须完全等于这些才算垃圾，避免误杀含"略"、"无"的正常答案）
    // 注意：判断题语境下的 "正确/错误/对/错" 是合法答案，但不在此处放行——由 _handleResponse 按
    // "AI 可用则 AI 复核、AI 不可用则直接采用" 的策略决定，避免题库低质判断答案直接误导答题
    if (/^(略|无|不确定|不知道|不清楚|未填写|待补充|略略略?|错误的?|正确的?|不对|不正确|以上都[是对]|以上都[不没错]|都不是|都是)$/i.test(str)) return true;
    // ★ 章节编号格式（如 "5.3 寻址方式"、"3.2.1 概述"、"2.5 总线"）— 题库返回了章节标题而非答案
    if (/^\d+\.\d+(\.[\d]+)?\s+[\u4e00-\u9fa5]/.test(str)) return true;
    // ★ AI 返回描述性文本而非答案（如 "一个正确的描述"、"直接解决"、"以这可能是正确的"）
    if (/^(一个|这个|那个|某种|任何|所有|每个|某个).{0,6}(描述|说法|选项|答案|结论|解释|分析|表述|值)$/i.test(str)) return true;
    if (/^(直接|间接|简单|复杂|快速|高效)(解决|处理|回答|作答|解答)$/i.test(str)) return true;
    if (/^(以|这|那|该|此).{0,4}(可能|应该|必定|肯定|或许|也许).{0,4}(正确|错误|对|错)/i.test(str)) return true;
    if (/^某个值$/.test(str)) return true;
    // ★ AI 返回空谈/废话（长度较短的无效回答）
    if (/^(有子网|有.*的IP|以网络|以接收|关于.*选项|选项是[A-D]|以下是|这是一个|根据题意|首先|我们需要|让我|题目要求)/i.test(str) && str.length < 60) return true;
    // ★ AI 返回推理/分析文本而非答案（含"题目描述"、"需要基于"、"无法直接"等推理关键词）
    if (/题目描述|无法直接|需要基于|基于常见|来推理|工作原理|但我|我需要|我无法|无法查看/.test(str) && str.length > 15) return true;
    // ★ AI 返回题目片段（如 "太网的介质访问控制" — 从题目截取的碎片）
    if (!isFromBank && cxai_currentQuestionMeta && cxai_currentQuestionMeta.questionText) {
        var _qCheck = cxai_currentQuestionMeta.questionText.trim();
        // 短答案(<=4字符)不参与子串判定，避免误杀 "I"/"II"/"III" 等选项
        if (str.length > 4 && str.length <= 30 && _qCheck.indexOf(str) !== -1) {
            // 排除：答案恰好是某个选项文本的情况
            var _opts2 = cxai_currentQuestionMeta.options || [];
            var _isOpt = _opts2.some(function(o) {
                var _c = o.replace(/^[A-Z]\s*/, '').replace(/[\n\r\t]/g, '').trim();
                return _c === str || _c.indexOf(str) !== -1 || str.indexOf(_c) !== -1;
            });
            if (!_isOpt) {
                console.log('[AI智脑Pro] 检测到答案是题目片段: "' + str + '"');
                return true;
            }
        }
    }
    // 纯标点/符号（如 "："、"。"、"、" 等不是有效答案）
    if (/^[：:。、，,；;！!？?…·\-—]+$/.test(str)) return true;
    // AI 回显 prompt 指令片段（如 "有正确答案，并用"|"分隔每个选项的完整文本"）
    if (/分隔.*选项|选项.*完整文本|返回.*选项|选择.*正确答案|直接返回|完整文本|的完整$|^项的|^选项的|^的选项/i.test(str) && str.length < 80) return true;
    // 判断题格式混入选择题（如 "- A: 正确"、"A.正确"、"B: 错误"）
    if (/^[—\-–]?\s*[A-Za-z]\s*[.:：]?\s*(正确|错误|对|错|是|否|√|×)\s*$/.test(str)) return true;
    // 过短且不含有效内容（2个字符以内，且不是有意义的单字答案）
    if (str.length <= 2 && !/^[\u4e00-\u9fa5a-zA-Z0-9]+$/.test(str)) return true;
    // ★ 题目回显检测：AI返回了题目文本的片段而非答案（短答案/题库答案跳过）
    if (!isFromBank && str.indexOf('#') === -1 && str.length > 20 && cxai_currentQuestionMeta && cxai_currentQuestionMeta.questionText) {
        // 如果答案与某个选项匹配，说明是正确答案而非回显
        var _opts = cxai_currentQuestionMeta.options || [];
        var _matched = _opts.some(function(opt) {
            var _clean = opt.replace(/^[A-Z]\s*/, '').replace(/[\n\r\t]/g, '').trim();
            return _clean === str || str.indexOf(_clean) !== -1 || _clean.indexOf(str) !== -1;
        });
        if (!_matched) {
            var _qText = cxai_currentQuestionMeta.questionText.trim();
            // 检查答案是否与题目有大量重叠（包含题目中连续15字以上的片段）
            if (_qText.length > 15 && str.length > 10) {
                for (var qi = 0; qi <= _qText.length - 15; qi++) {
                    var _frag = _qText.substring(qi, qi + 15);
                    if (str.indexOf(_frag) !== -1) {
                        console.log('[AI智脑Pro] 检测到答案回显题目片段: "' + _frag + '"');
                        return true;
                    }
                }
            }
        }
    }
    // ★ 推理过程检测：AI返回了推理/分析文本而非答案（含常见推理关键词且长度较长）
    if (str.length > 15 && /^(我们需要|首先|根据题目|由题意|设|令|假设|由于|因为|所以|通过计算|经过|分析|让我们|我们来|下面|接下来)/i.test(str)) return true;
    return false;
}


function cxaiProcessBankAnswer(answerList, optionsArr, type, questionText) {
    if (!Array.isArray(answerList) || !answerList.length) return null;
    if (cxai_currentQuestionMeta && optionsArr && optionsArr.length) cxai_currentQuestionMeta.options = optionsArr;
    if (type === 2 || type === 4 || type === 5 || type === 6 || type === 7) {
        return answerList.map(function (answer) { return String(answer); }).join('\n');
    }
    if (type === 3) {
        var value = answerList[0];
        var judge = typeof value === 'number' ? value === 0 ? 'true' : value === 1 ? 'false' : null : cxai_parseJudgeAnswer(value);
        return judge === null ? null : judge === 'true' ? '正确' : '错误';
    }
    if (answerList.some(function (answer) { return cxaiIsGarbageAnswer(answer, true, type, optionsArr); })) return null;
    return cxai_matchBankChoiceAnswers(answerList, optionsArr, type);
}


var _cxaiAnswerScopes = { automatic: null, manual: null };
var _cxaiProviderBackoff = Object.create(null);

const CXAI_VISUAL_CONSENT_KEY = 'cxai:question-vision:consented-models:v1';
const CXAI_VISUAL_ROOTS = '.questionLi,.Py-mian1,.TiMu,.question-item,.reading_answer,.singleQuesId,.whiteDiv,.ans-videoquiz';
const CXAI_VISUAL_HEADERS = '.mark_name,.Py-m1-title,.Zy_TItle,.question-name,.reader_answer_tit,.ans-videoquiz-title';
const CXAI_VISUAL_AREAS = CXAI_VISUAL_HEADERS + ',.stem_answer,.answerList,.Zy_ulTop,.option-list,.ans-videoquiz-opt,.question-content,.question-stem,.option-content';
const CXAI_VISUAL_HIDDEN_AREAS = '[data-cxai-ui],.cxai-question-card,#cxai-log-panel,.ans-attach-name,.edui-editor,.subEditor,.answer-analysis,.standard-answer,.question-analysis,.stuName,.userName,.student-name,.user-info,.userinfo,.exam-user,[data-user-id],textarea,[contenteditable=true]';

function cxai_questionVisualError(message) {
    var error = new Error(message);
    error.c = 0;
    error._needsReview = true;
    error._instant = true;
    return error;
}

function cxai_questionVisualSetting(key, fallback) {
    try {
        var value = localStorage.getItem('cxaiSetting.' + key);
        return value == null ? fallback : value === 'true';
    } catch (_) { return fallback; }
}

function cxai_questionVisualText(value) {
    return String(value == null ? '' : value).replace(/<[^>]+>/g, ' ')
        .replace(/(?:https?:\/\/|data:image\/)\S+/gi, ' ').replace(/&(?:nbsp|#160|#xa0);/gi, ' ').trim();
}

function cxai_questionVisualPrompt(payload, snapshot) {
    var allowed = { question: snapshot.text, options: snapshot.options };
    try {
        var parsed = JSON.parse(payload);
        if (typeof parsed.type === 'string') allowed.type = cxai_questionVisualText(parsed.type);
        if (typeof parsed.answer_format === 'string') allowed.answer_format = cxai_questionVisualText(parsed.answer_format);
        if (Number.isInteger(parsed.blank_count) && parsed.blank_count > 0) allowed.blank_count = parsed.blank_count;
        if (parsed.preserve_whitespace === true) allowed.preserve_whitespace = true;
    } catch (_) {}
    return JSON.stringify(allowed);
}

function cxai_visualEndpoint(endpoint) {
    var raw = String(endpoint || '').trim();
    if (!raw) return '';
    try {
        var input = new URL(raw);
        if (input.username || input.password || input.hash) return '';
        if (input.protocol !== 'https:' && !(input.protocol === 'http:' && /^(?:localhost|127\.0\.0\.1|\[::1\])$/i.test(input.hostname))) return '';
        var query = input.search;
        input.search = '';
        var url = new URL(cxaiNormalizeEndpoint(input.href));
        url.search = query;
        return url.href;
    } catch (_) { return ''; }
}

function cxai_visualModelIdentity(config) {
    var endpoint = cxai_visualEndpoint(config && config.provider && config.provider.endpoint);
    if (!endpoint || !config.key || !config.model) return '';
    return JSON.stringify([String(config.key), String(config.model), endpoint]);
}

function cxai_readVisualConsents() {
    try {
        var value = typeof GM_getValue === 'function' ? GM_getValue(CXAI_VISUAL_CONSENT_KEY, []) : [];
        return Array.isArray(value) ? value.filter(function (item) { return typeof item === 'string' && item.length < 4096; }).slice(-100) : [];
    } catch (_) { return []; }
}

function cxai_visualModelAllowed(config) {
    var identity = cxai_visualModelIdentity(config);
    return !!identity && cxai_readVisualConsents().indexOf(identity) !== -1;
}

function cxai_visualModelCurrent(config) {
    try {
        return cxai_visualModelAllowed(config) &&
            cxai_visualModelIdentity(config) === cxai_visualModelIdentity(cxaiGetProviderConfig());
    } catch (_) { return false; }
}

async function cxai_setVisualModelAllowed(config, enabled) {
    var identity = cxai_visualModelIdentity(config);
    if (!identity) throw new Error('未选择模型，或其接口不是支持的 HTTPS / 本地 HTTP 地址');
    if (typeof GM_setValue !== 'function') throw new Error('脚本管理器无法保存识图授权');
    var values = cxai_readVisualConsents().filter(function (item) { return item !== identity; });
    if (enabled === true) values.push(identity);
    await GM_setValue(CXAI_VISUAL_CONSENT_KEY, values.slice(-100));
    return enabled === true;
}

function cxai_questionVisualRoot(meta) {
    var node = meta && (meta.questionRoot || meta.root);
    if (node && !node.nodeType && node[0]) node = node[0];
    if (!node || node.nodeType !== 1 || !node.ownerDocument || !node.matches || !node.querySelectorAll) return null;
    var doc = node.ownerDocument;
    if (node === doc.body || node === doc.documentElement || !node.matches(CXAI_VISUAL_ROOTS)) return null;
    return node;
}

function cxai_questionVisualSingleRoot(root) {
    if (!root || root.querySelectorAll(CXAI_VISUAL_ROOTS).length > 0) return false;
    if (!root.matches('.whiteDiv')) return true;
    // This class is also used for containers other than individual exam questions.
    return root.querySelectorAll('.mark_name').length === 1 &&
        root.querySelectorAll('#submitTest').length === 1 && root.querySelectorAll('.stem_answer').length === 1;
}

function cxai_questionVisualHasMarkup(value) {
    return /<\s*(?:img|svg|canvas|math|mjx-container)\b/i.test(String(value || ''));
}

function cxai_questionVisualSnapshot(meta, questionText, options) {
    var root = cxai_questionVisualRoot(meta);
    var sourceText = String(questionText || meta && meta.questionText || '');
    var optionTexts = Array.isArray(options) ? options.slice() : [];
    var plainText = cxai_questionVisualText(sourceText);
    var significantText = plainText.replace(/(?:单选题|多选题|判断题|填空题|简答题|论述题|计算题|图片题|根据[下此]图|如图所示|见图|请看图|看图|如图|随堂练习题|视频弹题)/g, '')
        .replace(/[\s\d.．、,:：;；()（）[\]【】?？!！_\-分]+/g, '');
    var elements = root ? Array.prototype.slice.call(root.querySelectorAll('img,canvas,svg,math,mjx-container')).filter(function (node) {
        var view = node.ownerDocument && node.ownerDocument.defaultView;
        try {
            var area = node.closest(CXAI_VISUAL_AREAS);
            if (!area || !root.contains(area) || node.closest(CXAI_VISUAL_HIDDEN_AREAS) || node.hidden || node.getAttribute('aria-hidden') === 'true') return false;
            if (view && view.getComputedStyle) {
                var style = view.getComputedStyle(node);
                if (style.display === 'none' || style.visibility === 'hidden') return false;
            }
            return true;
        } catch (_) { return false; }
    }) : [];
    var doc = root && root.ownerDocument || null;
    var frames = [], docHref = doc ? String(doc.URL || '') : '';
    try {
        var frameDocument = doc;
        while (frameDocument && frameDocument.defaultView && frameDocument.defaultView.frameElement && frames.length < 12) {
            var frame = frameDocument.defaultView.frameElement;
            frames.push({ node: frame, document: frameDocument, src: frame.getAttribute('src') || '' });
            frameDocument = frame.ownerDocument;
        }
    } catch (_) {}
    var hasVisual = elements.length > 0 || cxai_questionVisualHasMarkup(sourceText) ||
        cxai_questionVisualHasMarkup(meta && meta.questionText) || optionTexts.some(cxai_questionVisualHasMarkup);
    return {
        meta: meta || null, root: root, document: doc, documentView: doc && doc.defaultView, frames: frames, documentHref: docHref,
        href: typeof location !== 'undefined' ? String(location.href) : '',
        questionId: String(meta && (meta.questionId || meta.id) || ''),
        text: plainText, options: optionTexts.map(cxai_questionVisualText),
        hasVisual: hasVisual, pureImage: hasVisual && significantText.length < 8, elements: elements,
        sources: elements.map(function (node) { return node.getAttribute('src') || ''; }),
        signature: [sourceText, optionTexts.join('\n'), elements.map(function (node) {
            return String(node.getAttribute('src') || node.tagName || '');
        }).join('\n')].join('\n')
    };
}

function cxai_questionVisualCurrent(snapshot, scope) {
    if (!snapshot || !scope || typeof scope.active !== 'function' || !scope.active()) return false;
    if (snapshot.meta && scope.contextMeta && snapshot.meta !== scope.contextMeta) return false;
    if (typeof location !== 'undefined' && snapshot.href !== String(location.href)) return false;
    if (!snapshot.root || snapshot.root.isConnected === false || snapshot.root.ownerDocument !== snapshot.document) return false;
    if (snapshot.documentHref !== String(snapshot.document.URL || '') || snapshot.document.defaultView !== snapshot.documentView) return false;
    try {
        if (snapshot.frames.some(function (entry) {
            return entry.node.isConnected === false || entry.node.contentDocument !== entry.document || (entry.node.getAttribute('src') || '') !== entry.src;
        })) return false;
        return snapshot.elements.every(function (node, index) {
            return node.isConnected !== false && snapshot.root.contains(node) && (node.getAttribute('src') || '') === snapshot.sources[index];
        });
    } catch (_) { return false; }
}

function cxai_waitQuestionVisual(promise, snapshot, scope, timeout, timeoutMessage) {
    return new Promise(function (resolve, reject) {
        var done = false, timer = null, poll = null;
        var handle = { abort: function () { finish(cxai_questionVisualError('题目已切换或暂停，图题处理已取消')); } };
        function finish(error, value) {
            if (done) return;
            done = true;
            clearTimeout(timer);
            clearInterval(poll);
            if (scope.release) scope.release(handle);
            if (error) reject(error); else resolve(value);
        }
        Promise.resolve(promise).then(function (value) {
            if (!cxai_questionVisualCurrent(snapshot, scope)) finish(cxai_questionVisualError('题目已切换，图题结果已丢弃'));
            else finish(null, value);
        }, function (error) { finish(error && error._needsReview ? error : cxai_questionVisualError('图题处理失败，请手动核对')); });
        if (!cxai_questionVisualCurrent(snapshot, scope)) { finish(cxai_questionVisualError('当前题目已失效，请重新处理')); return; }
        if (scope.track) scope.track(handle);
        if (done) return;
        timer = setTimeout(function () { finish(cxai_questionVisualError(timeoutMessage)); }, Math.max(1, timeout));
        poll = setInterval(function () {
            if (!cxai_questionVisualCurrent(snapshot, scope)) finish(cxai_questionVisualError('题目已切换或暂停，图题结果已丢弃'));
        }, 100);
    });
}

function cxai_visualRasterElement(node, doc) {
    var width = node.naturalWidth || node.width, height = node.naturalHeight || node.height;
    if (!(width > 0 && height > 0)) throw cxai_questionVisualError('题目图片未加载，保留待核对');
    var scale = Math.min(1, 1100 / width, 1400 / height);
    var raster = doc.createElement('canvas');
    raster.width = Math.max(1, Math.round(width * scale));
    raster.height = Math.max(1, Math.round(height * scale));
    var data;
    try {
        var ctx = raster.getContext('2d');
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, raster.width, raster.height);
        ctx.drawImage(node, 0, 0, raster.width, raster.height);
        data = raster.toDataURL('image/jpeg', 0.85);
    } catch (_) { throw cxai_questionVisualError('题目图片受跨域限制或画布不可读，保留待核对'); }
    if (!/^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(data) || data.length > 2 * 1024 * 1024) {
        throw cxai_questionVisualError('题目图片超过局部截图限制，保留待核对');
    }
    var image = doc.createElement('img');
    image.src = data;
    return image;
}

function cxai_cloneQuestionVisual(node, doc, sourceDoc, counts, root) {
    if (node.nodeType === 3) return doc.createTextNode(node.nodeValue || '');
    if (node.nodeType !== 1 || ++counts.nodes > 1000) return null;
    var tag = String(node.tagName || '').toUpperCase();
    if (/^(?:INPUT|TEXTAREA|BUTTON|IFRAME|VIDEO|AUDIO|SCRIPT|STYLE|FORM|TEMPLATE)$/.test(tag) ||
        node !== root && node.matches(CXAI_VISUAL_HIDDEN_AREAS)) return null;
    if (node === root) {
        var safeRoot = doc.createElement('div');
        var style = sourceDoc.defaultView && sourceDoc.defaultView.getComputedStyle(node);
        if (style && (style.display === 'none' || style.visibility === 'hidden')) return null;
        for (var i = 0; i < node.childNodes.length; i++) {
            var child = cxai_cloneQuestionVisual(node.childNodes[i], doc, sourceDoc, counts, root);
            if (child) safeRoot.appendChild(child);
        }
        return safeRoot;
    }
    if (tag === 'IMG' || tag === 'CANVAS') {
        if (++counts.images > 12) throw cxai_questionVisualError('题目图像过多，请手动核对');
        return cxai_visualRasterElement(node, doc);
    }
    // Never clone active markup or attributes. SVG and MathML require a verified local renderer.
    if (/^(?:SVG|MATH|MJX-CONTAINER)$/.test(tag)) throw cxai_questionVisualError('检测到尚不能可靠截图的公式或矢量图，请手动核对');
    var target = doc.createElement(/^(?:DIV|P|SPAN|BR|B|STRONG|I|EM|U|SUB|SUP|PRE|CODE|UL|OL|LI|TABLE|THEAD|TBODY|TR|TD|TH|H1|H2|H3|H4)$/.test(tag) ? tag.toLowerCase() : 'span');
    for (var j = 0; j < node.childNodes.length; j++) {
        var copy = cxai_cloneQuestionVisual(node.childNodes[j], doc, sourceDoc, counts, root);
        if (copy) target.appendChild(copy);
    }
    return target;
}

function cxai_createQuestionVisualPanel(snapshot) {
    var doc = snapshot.document;
    var panel = doc.createElement('div');
    panel.setAttribute('data-cxai-visual-capture', '');
    panel.style.cssText = 'all:initial;display:block;position:fixed;left:-10000px;top:0;width:720px;max-width:720px;box-sizing:border-box;padding:16px;background:#fff;color:#111;font:16px/1.5 sans-serif;overflow-wrap:anywhere;';
    var areas = snapshot.elements.map(function (node) { return node.closest(CXAI_VISUAL_AREAS); }).filter(function (node, index, all) {
        return node && all.indexOf(node) === index && !all.some(function (other) { return other !== node && other && other.contains(node); });
    });
    var counts = { nodes: 0, images: 0 };
    var title = doc.createElement('p');
    title.textContent = snapshot.text;
    if (snapshot.text) panel.appendChild(title);
    snapshot.options.forEach(function (option, index) {
        var label = doc.createElement('div');
        label.textContent = String.fromCharCode(65 + index) + '. ' + option;
        panel.appendChild(label);
    });
    areas.forEach(function (area) {
        var clean = cxai_cloneQuestionVisual(area, doc, doc, counts, area);
        if (clean) panel.appendChild(clean);
    });
    if (counts.nodes > 1000 || !counts.images || counts.images > 12) throw cxai_questionVisualError('题目中没有可靠可截取的图，或图像过多，请手动核对');
    panel.querySelectorAll('img').forEach(function (image) {
        image.style.cssText = 'all:initial;display:block;max-width:100%;max-height:1100px;width:auto;height:auto;margin:6px auto;';
    });
    doc.body.appendChild(panel);
    return panel;
}

function cxai_waitQuestionImages(images, detachments) {
    return Promise.all(images.map(function (image) {
        if (image.complete) return image.naturalWidth > 0 ? Promise.resolve() : Promise.reject(cxai_questionVisualError('题目图片加载失败，保留待核对'));
        return new Promise(function (resolve, reject) {
            function detach() { image.removeEventListener('load', loaded); image.removeEventListener('error', failed); }
            function loaded() { detach(); if (image.naturalWidth > 0) resolve(); else failed(); }
            function failed() { detach(); reject(cxai_questionVisualError('题目图片加载失败，保留待核对')); }
            image.addEventListener('load', loaded, { once: true });
            image.addEventListener('error', failed, { once: true });
            detachments.push(detach);
            if (image.complete) loaded();
        });
    }));
}

function cxai_prepareQuestionVisual(snapshot, scope) {
    if (!snapshot || !snapshot.hasVisual) return Promise.resolve(null);
    if (!snapshot.root || !cxai_questionVisualSingleRoot(snapshot.root) || !snapshot.elements.length) {
        return Promise.reject(cxai_questionVisualError('未定位到单题图像区域，本题保留待核对'));
    }
    if (!cxai_questionVisualCurrent(snapshot, scope)) return Promise.reject(cxai_questionVisualError('题目上下文已变化，停止截图'));
    if (typeof html2canvas !== 'function') return Promise.reject(cxai_questionVisualError('题目截图组件未就绪，图题保留待核对'));
    var cache = scope._cxaiQuestionVisual;
    if (cache && cache.root === snapshot.root && cache.meta === snapshot.meta && cache.signature === snapshot.signature) return cache.promise;
    var budget = function (limit) { return Math.max(1, Math.min(limit, typeof scope.remaining === 'function' ? scope.remaining() : limit)); };
    var images = snapshot.elements.filter(function (node) { return String(node.tagName || '').toUpperCase() === 'IMG'; });
    var listeners = [], panel = null;
    var prepared = cxai_waitQuestionVisual(cxai_waitQuestionImages(images, listeners), snapshot, scope, budget(3500), '题目图片尚未加载，请稍后核对').then(function () {
        if (!cxai_questionVisualCurrent(snapshot, scope)) throw cxai_questionVisualError('当前题目已变化，停止截图');
        panel = cxai_createQuestionVisualPanel(snapshot);
        return cxai_waitQuestionVisual(cxai_waitQuestionImages(Array.prototype.slice.call(panel.querySelectorAll('img')), listeners),
            snapshot, scope, budget(3500), '题目图片无法可靠渲染，请手动核对');
    }).then(function () {
        if (!cxai_questionVisualCurrent(snapshot, scope)) throw cxai_questionVisualError('当前题目已变化，停止截图');
        var rect = panel.getBoundingClientRect();
        var width = Math.ceil(rect.width), height = Math.ceil(rect.height);
        if (!(width > 0 && height > 0) || height > 4800) throw cxai_questionVisualError('单题局部内容超过截图限制，请手动核对');
        var scale = Math.min(1.5, 1600 / width, 2400 / height, Math.sqrt(3000000 / (width * height)));
        return cxai_waitQuestionVisual(html2canvas(panel, {
            allowTaint: false, useCORS: false, backgroundColor: '#ffffff', logging: false, imageTimeout: 3000,
            width: width, height: height, scale: scale,
            onclone: function (_, clone) {
                clone.style.left = '0';
                clone.style.position = 'absolute';
            }
        }), snapshot, scope, budget(8000), '题目截图超时，请手动核对');
    }).then(function (canvas) {
        if (!cxai_questionVisualCurrent(snapshot, scope)) throw cxai_questionVisualError('旧题目截图已丢弃');
        if (!canvas || !(canvas.width > 0 && canvas.height > 0) || canvas.width > 2400 || canvas.height > 2400 || canvas.width * canvas.height > 3200000) {
            throw cxai_questionVisualError('题目截图尺寸异常，请手动核对');
        }
        var imageData;
        try { imageData = canvas.toDataURL('image/jpeg', 0.85); } catch (_) { throw cxai_questionVisualError('题目图片跨域受限，无法取得可靠截图'); }
        if (!/^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(String(imageData)) || imageData.length > 4 * 1024 * 1024) {
            throw cxai_questionVisualError('题目截图无效或超过4MiB，保留待核对');
        }
        return { imageData: imageData, snapshot: snapshot };
    }).finally(function () {
        listeners.forEach(function (detach) { detach(); });
        if (panel) panel.remove();
    });
    scope._cxaiQuestionVisual = { root: snapshot.root, meta: snapshot.meta, signature: snapshot.signature, promise: prepared };
    return prepared;
}


function cxai_getRequestApiKey(providerKey, provider, selectedConfig) {
    var key = '';
    try { key = (JSON.parse(localStorage.getItem('cxaiSetting.apiKeys') || '{}'))[providerKey] || ''; } catch (_) {}
    if (!key && selectedConfig && providerKey === selectedConfig.key) key = selectedConfig.apiKey || '';
    if (!key && provider && provider.isCustom) key = provider.apiKey || '';
    return key;
}

function cxai_answerBudget(modelCount, rawMode) {
    var count = Math.max(1, Math.min(10, Number(modelCount) || 1));
    return Math.min(600000, count * 120000 + (rawMode ? 30000 : 90000));
}

function cxai_parseRetryAfter(headers, now) {
    var match = String(headers || '').match(/(?:^|\r?\n)retry-after\s*:\s*([^\r\n]+)/i);
    if (!match) return 15000;
    var value = match[1].trim(), delay;
    if (/^\d+(?:\.\d+)?$/.test(value)) delay = Number(value) * 1000;
    else delay = Date.parse(value) - (now == null ? Date.now() : now);
    return isFinite(delay) ? Math.max(1000, Math.min(86400000, delay)) : 15000;
}

function cxai_answerServiceKey(url) {
    try { return new URL(url).origin; } catch (_) { return String(url || '').replace(/\/+$/, ''); }
}

function cxai_answerSwitchError(key, cancelled) {
    var image = key === 'autoQuestionImage';
    var error = new Error(key === 'aiAnswerEnabled' ? '自动 AI 已关闭，当前模型请求已停止' : image ? '自动图片题已关闭，图片题保留待核对' :
        cancelled ? '自动搜题总开关已关闭，当前自动查询已停止' :
            '自动搜题总开关已关闭（设置 → 自动搜题），未查询题库或模型');
    error.c = 0;
    error._instant = true;
    if (image) error._needsReview = true;
    error._answerSwitch = key;
    if (cancelled) error._cancelled = true;
    return error;
}

function cxai_applyAnswerSwitch(key, enabled) {
    if (key === 'sub' && enabled) {
        cxai_clearChapterDraftLeave();
        if (typeof _cxaiStudyChapterConfirmation !== 'undefined' && _cxaiStudyChapterConfirmation) _cxaiStudyChapterConfirmation.cancel();
    }
    if (key === 'searchEnabled' && enabled && typeof _cxaiStudyChapterConfirmation !== 'undefined' &&
        _cxaiStudyChapterConfirmation) _cxaiStudyChapterConfirmation.cancel();
    if (enabled || !_cxaiAnswerScopes) return;
    var scope = _cxaiAnswerScopes.automatic;
    if (scope && (key === 'searchEnabled' || key === 'autoQuestionImage' && scope.visual ||
        key === 'aiAnswerEnabled' && scope.usesAI)) {
        scope.cancel(cxai_answerSwitchError(key, true));
    }
    if (key === 'searchEnabled' && typeof cxai_getActiveTaskScope === 'function' &&
        typeof cxai_skipDisabledChapterQuiz === 'function') {
        cxai_skipDisabledChapterQuiz(cxai_getActiveTaskScope());
    }
}

// 设置面板和当前题可能运行在不同的 iframe 沙箱里。
function cxai_watchAnswerSwitches() {
    if (typeof GM_addValueChangeListener !== 'function' || typeof localStorage._getPrefix !== 'function') return;
    ['searchEnabled', 'autoQuestionImage', 'aiAnswerEnabled', 'courseAutoNavigate', 'sub'].forEach(function (key) {
        try {
            GM_addValueChangeListener(localStorage._getPrefix() + 'cxaiSetting.' + key, function (_, oldValue, value, remote) {
                if (!remote || value === oldValue) return;
                if ((key === 'searchEnabled' || key === 'sub') && typeof cxai_refreshAnswerSettingsVisibility === 'function') {
                    if (typeof document !== 'undefined') cxai_refreshAnswerSettingsVisibility(document);
                    try { if (top.document !== document) cxai_refreshAnswerSettingsVisibility(top.document); } catch (_) {}
                }
                if (key === 'sub') { cxai_applyAnswerSwitch(key, value === 'true'); return; }
                if (key === 'courseAutoNavigate') {
                    if (value === 'false') cxai_stopStudyNavigation();
                    else if (value === 'true') cxai_resumeStudyNavigation();
                } else if (value === 'true' || value === 'false') cxai_applyAnswerSwitch(key, value === 'true');
            });
        } catch (_) {}
    });
}
cxai_watchAnswerSwitches();

function cxai_cancelAnswerRequests(rawMode, reason) {
    if (!_cxaiAnswerScopes) return;
    var channels = rawMode == null ? ['automatic', 'manual'] : [rawMode ? 'manual' : 'automatic'];
    channels.forEach(function (channel) {
        var scope = _cxaiAnswerScopes[channel];
        if (scope) scope.cancel({ c: 0, _instant: true, _cancelled: true,
            _paused: reason === 'paused', message: reason === 'paused' ? '任务已暂停，请恢复后重试本题' : (reason || '请求已取消') });
    });
}

function cxai_waitForAnswerResume(restart, reject, meta, href, visual) {
    var waiting = true, timer = null;
    function close() {
        if (!waiting) return;
        waiting = false;
        clearInterval(timer);
        if (typeof window !== 'undefined' && window.removeEventListener) window.removeEventListener('pagehide', leaving);
        if (_cxaiAnswerScopes.automatic === waiter) _cxaiAnswerScopes.automatic = null;
    }
    function cancel(error) {
        if (!waiting || error && error._paused) return;
        close();
        reject(error || { c: 0, _instant: true, _cancelled: true, message: '题目已切换，暂停中的请求已取消' });
    }
    function leaving() { cancel({ c: 0, _instant: true, _cancelled: true, message: '页面已离开，暂停中的请求已取消' }); }
    var waiter = { close: close, cancel: cancel, visual: visual };
    _cxaiAnswerScopes.automatic = waiter;
    timer = setInterval(function () {
        if (!waiting) return;
        if (typeof location !== 'undefined' && String(location.href) !== href) { leaving(); return; }
        if (meta && typeof cxai_currentQuestionMeta !== 'undefined' && cxai_currentQuestionMeta !== meta) { cancel(); return; }
        if (localStorage.getItem('cxaiSetting.searchEnabled') === 'false') { cancel(cxai_answerSwitchError('searchEnabled', true)); return; }
        if (visual && !cxai_questionVisualSetting('autoQuestionImage', true)) { cancel(cxai_answerSwitchError('autoQuestionImage', true)); return; }
        if (!cxai_isPaused()) { close(); restart(); }
    }, 250);
    if (typeof window !== 'undefined' && window.addEventListener) window.addEventListener('pagehide', leaving);
    return waiter;
}

function cxai_createAnswerScope(rawMode, budgetMs, onCancel) {
    if (!_cxaiAnswerScopes) _cxaiAnswerScopes = { automatic: null, manual: null };
    if (!_cxaiProviderBackoff) _cxaiProviderBackoff = Object.create(null);
    var channel = rawMode ? 'manual' : 'automatic';
    cxai_cancelAnswerRequests(rawMode, '已取消上一道题的过期请求');
    var handles = [], timers = [], open = true;
    var meta = typeof cxai_currentQuestionMeta !== 'undefined' ? cxai_currentQuestionMeta : null;
    var href = typeof location !== 'undefined' ? String(location.href) : '';
    var taskScope = !rawMode && typeof cxai_getActiveTaskScope === 'function' ? cxai_getActiveTaskScope() : null;
    var unbindTaskScope = null;
    var deadline = Date.now() + Math.max(1, budgetMs);
    var poll = null;
    function close() {
        if (!open) return;
        open = false;
        if (poll !== null) clearInterval(poll);
        if (unbindTaskScope) unbindTaskScope();
        timers.forEach(clearTimeout);
        timers = [];
        if (typeof window !== 'undefined' && window.removeEventListener) window.removeEventListener('pagehide', leaving);
        if (_cxaiAnswerScopes[channel] === scope) _cxaiAnswerScopes[channel] = null;
        var pending = handles.slice();
        handles = [];
        pending.forEach(function (handle) { try { if (handle && typeof handle.abort === 'function') handle.abort(); } catch (_) {} });
    }
    function cancel(error) {
        if (!open) return;
        close();
        onCancel(error || { c: 0, _instant: true, _cancelled: true, message: '请求已取消' });
    }
    function leaving() { cancel({ c: 0, _instant: true, _cancelled: true, message: '页面已离开，请求已取消' }); }
    function active() {
        if (!open) return false;
        if (!rawMode && localStorage.getItem('cxaiSetting.searchEnabled') === 'false') {
            cancel(cxai_answerSwitchError('searchEnabled', true));
        } else if (!rawMode && scope.visual && !cxai_questionVisualSetting('autoQuestionImage', true)) {
            cancel(cxai_answerSwitchError('autoQuestionImage', true));
        } else if (!rawMode && scope.usesAI && localStorage.getItem('cxaiSetting.aiAnswerEnabled') === 'false') {
            cancel(cxai_answerSwitchError('aiAnswerEnabled', true));
        } else if (Date.now() >= deadline) {
            cancel({ c: 666, _timeout: true, message: '本题请求已达到总时限，请检查后重试' });
        } else if (!rawMode && typeof cxai_isPaused === 'function' && cxai_isPaused()) {
            cancel({ c: 0, _instant: true, _cancelled: true, _paused: true, message: '任务已暂停，请恢复后重试本题' });
        } else if (typeof location !== 'undefined' && String(location.href) !== href) {
            leaving();
        } else if (!rawMode && meta && typeof cxai_currentQuestionMeta !== 'undefined' && cxai_currentQuestionMeta !== meta) {
            cancel({ c: 0, _instant: true, _cancelled: true, message: '题目已切换，旧请求已取消' });
        }
        return open;
    }
    var scope = {
        active: active,
        contextMeta: meta,
        contextHref: href,
        remaining: function () { return Math.max(0, deadline - Date.now()); },
        close: close,
        cancel: cancel,
        model: null,
        visual: false,
        usesAI: false,
        track: function (handle) {
            if (!handle) return;
            if (!open) { try { if (typeof handle.abort === 'function') handle.abort(); } catch (_) {} }
            else handles.push(handle);
        },
        release: function (handle) { var i = handles.indexOf(handle); if (i !== -1) handles.splice(i, 1); },
        schedule: function (callback, delay) {
            if (!active()) return null;
            var timer = setTimeout(function () {
                var i = timers.indexOf(timer);
                if (i !== -1) timers.splice(i, 1);
                if (active()) callback();
            }, Math.max(0, delay || 0));
            timers.push(timer);
            return timer;
        }
    };
    _cxaiAnswerScopes[channel] = scope;
    if (taskScope) unbindTaskScope = taskScope.onCleanup(function () {
        cancel({ c: 0, _instant: true, _cancelled: true, message: '原课程任务已停止，旧请求已取消' });
    });
    if (!open) return scope;
    poll = setInterval(active, 250);
    if (typeof window !== 'undefined' && window.addEventListener) window.addEventListener('pagehide', leaving);
    return scope;
}

if (typeof cxaiPrivateBridge !== 'undefined') cxaiPrivateBridge.cancelAnswer = cxai_cancelAnswerRequests;

function cxai_getAnswer(_t, _q, retryCount = 0, rawMode = false, skipModelIdx = 0) {
    var preserveWhitespace = Boolean(_q && _q.preserveWhitespace);
    cxaiPrivateBridge.getAnswer = cxai_getAnswer;
    if (!rawMode && cxai_isPaused()) {
        console.log('[AI智脑Pro] cxai_getAnswer: 已暂停');
        return Promise.reject({ 'c': 0, _instant: true, _paused: true });
    }
    // 总开关不会影响手动划词，但自动入口需要可展示的拦截原因。
    if (!rawMode && localStorage.getItem('cxaiSetting.searchEnabled') === 'false') {
        return Promise.reject(cxai_answerSwitchError('searchEnabled', false));
    }
    // 兼容: _q 既可为字符串(旧调用),也可为 cxai_buildPrompt() 返回的 { payload, display } 对象
    let _payload, _display
    if (_q && typeof _q === 'object' && (_q.payload != null || _q.display != null)) {
        _payload = _q.payload != null ? String(_q.payload) : ''
        _display = _q.display != null ? String(_q.display) : _payload
    } else {
        _payload = _q == null ? '' : String(_q)
        _display = _payload
    }
    let _qPrefix = ''
    if (cxai_currentQuestionMeta) {
        var _m = cxai_currentQuestionMeta
        _qPrefix = '第' + ((_m.index != null ? _m.index : -1) + 1)
        if (_m.total) _qPrefix += '/' + _m.total
        _qPrefix += '题 [' + (_m.typeName || '未知') + '] '
    }
    cxai_logger(cxai_logQuestion(_qPrefix + '题目:' + _display), 'pink')
    cxaiCfg._lastAnswerIsAi = false;  // 默认按题库节奏；若本次由 AI 命中，_handleResponse 会置为 true
    // 答题节奏提示（仅本次会话首次提示一次，用户已知道自己设了什么，逐题重复纯属刷屏）
    var _bankSec = (parseFloat(localStorage.getItem('cxaiSetting.time')) || 2.5)
    var _aiSec = (parseFloat(localStorage.getItem('cxaiSetting.aiTime')) || 2.5)
    if ((_bankSec !== 2.5 || _aiSec !== 2.5) && !window._cxaiPaceLogged) {
        window._cxaiPaceLogged = true;
        cxai_logger(_qPrefix + '答题节奏：题库' + _bankSec + '秒 | AI' + _aiSec + '秒（仅提示一次）', 'gray')
    }
    // 在日志中插入一条 "AI 思考中..." 占位行, 拿到响应后原地替换为答案/错误, 避免独立提示框反复出现/消失
    let _thinkingHtml = 'AI 思考中...' + (retryCount > 0 ? '（第' + (retryCount + 1) + '次）' : '')
    let $thinkingLog = cxai_logger(_thinkingHtml, 'gray')
    return new Promise((_resolve, _reject) => {
        let _u = cxai_getCk('_uid') || cxai_getCk('UID')
        let requestCompleted = false;
        let _bankJudgeFallback = null;
        let _questionVisual = null;
        let _visualSnapshot = null;
        let longWaitTimer = null;
        let requestScope = null;
        let settled = false;
        function finish() {
            requestCompleted = true;
            clearTimeout(longWaitTimer);
            if (requestScope) requestScope.close();
        }
        function resolve(answer) {
            if (settled) return;
            settled = true;
            var model = requestScope && requestScope.model;
            if (!rawMode && requestScope && typeof cxai_recordFormulaForReview === 'function') {
                try { cxai_recordFormulaForReview(answer, requestScope.contextMeta); } catch (_) {}
            }
            finish();
            if (rawMode && model) {
                _resolve({ _answer: answer, _modelIndex: model.index, _nextModelIndex: model.index + 1,
                    _modelCount: model.count, _sequenceKey: model.sequenceKey, _modelKey: model.key, _modelLabel: model.label });
            } else _resolve(answer);
        }
        function reject(error) {
            if (settled) return;
            settled = true;
            finish();
            _reject(error);
        }
        function finishQuestionTimeout() {
            if (settled) return;
            if (!rawMode && localStorage.getItem('cxaiSetting.searchEnabled') === 'false') {
                reject(cxai_answerSwitchError('searchEnabled', true));
                return;
            }
            if (!rawMode && requestScope && requestScope.visual && !cxai_questionVisualSetting('autoQuestionImage', true)) {
                reject(cxai_answerSwitchError('autoQuestionImage', true));
                return;
            }
            var sameQuestion = requestScope && requestScope.contextMeta === cxai_currentQuestionMeta;
            var samePage = typeof location === 'undefined' || requestScope && requestScope.contextHref === String(location.href);
            if (!rawMode && sameQuestion && samePage && !cxai_isPaused() && _bankJudgeFallback && _bankJudgeFallback.answer) {
                var fallback = _bankJudgeFallback.answer;
                cxaiCfg._lastAnswerIsAi = false;
                cxai_updateLogEntry($thinkingLog, 'AI 复核达到时限，采用题库答案：' + (_bankJudgeFallback.display || fallback), 'orange');
                _bankJudgeFallback = null;
                resolve(fallback);
                return;
            }
            cxai_updateLogEntry($thinkingLog, '本题请求达到总时限，已取消未完成请求；请检查后重试', 'red');
            reject({ c: 666, _timeout: true, message: '本题请求超时' });
        }

        // 按用户设置的搜题间隔节流：计算本次需要等待的 ms，并预订下一次可发起时间
        // rawMode（划词搜题）不参与节流，不受自动答题间隔限制
        let _intervalSec = rawMode ? 0 : parseInt(localStorage.getItem('cxaiSetting.reqIntervalTime'), 10)
        if (!isFinite(_intervalSec) || _intervalSec < 0) _intervalSec = rawMode ? 0 : ((cxaiCfg && cxaiCfg.reqIntervalTime) || 0)
        let _intervalMs = Math.min(60000, _intervalSec * 1000)
        let _nowTs = Date.now()
        let _waitMs = rawMode ? 0 : Math.max(0, _cxaiNextAiAllowedAt - _nowTs)
        // 预订下一次最早可发起时刻：当前/解锁时间 + 间隔（rawMode 不预订，不影响后续节流）
        if (!rawMode) _cxaiNextAiAllowedAt = Math.max(_nowTs, _cxaiNextAiAllowedAt) + _intervalMs
        if (_waitMs > 0 && !rawMode) {
            cxai_updateLogEntry($thinkingLog, '搜题间隔限制，等待 ' + Math.round(_waitMs / 1000) + 's 后发起请求...', 'gray')
        }

        var _budgetModelCount = 1;
        try {
            var _budgetConfig = cxaiGetProviderConfig();
            _budgetModelCount = cxai_buildRetrySequence(_budgetConfig.key, _budgetConfig.model).length || 1;
        } catch (_) {}
        requestScope = cxai_createAnswerScope(rawMode, cxai_answerBudget(_budgetModelCount, rawMode) + _waitMs, function (error) {
            if (settled) return;
            if (error._timeout) { finishQuestionTimeout(); return; }
            cxai_updateLogEntry($thinkingLog, error.message || '请求已取消', error._cancelled ? 'orange' : 'red');
            if (error._paused && !rawMode) {
                requestCompleted = true;
                clearTimeout(longWaitTimer);
                cxai_waitForAnswerResume(function () {
                    cxai_getAnswer(_t, _q, retryCount, rawMode, skipModelIdx).then(resolve).catch(reject);
                }, reject, requestScope.contextMeta, requestScope.contextHref, requestScope.visual);
                return;
            }
            reject(error);
        });
        longWaitTimer = setTimeout(function () {
            finishQuestionTimeout();
        }, requestScope.remaining());

        requestScope.schedule(function () {
        if (requestCompleted) return;

        // 请求实际发起前，若节流等待行还在显示，更新为"思考中"
        if (_waitMs > 0) {
            let _resumeHtml = 'AI 思考中...' + (retryCount > 0 ? '（第' + (retryCount + 1) + '次）' : '')
            cxai_updateLogEntry($thinkingLog, _resumeHtml, 'gray')
        }

        // 读取 Provider 配置
        var _cfg = cxaiGetProviderConfig();
        var _useProvider = !!_cfg.apiKey;  // 有 API Key 走直连，否则走代理

        // 检查是否有任何答案来源（题库 或 AI Provider/代理）
        var _hasQuestionBank = localStorage.getItem('cxaiSetting.icodefEnabled') === 'true'
            || localStorage.getItem('cxaiSetting.n1Enabled') === 'true'
            || localStorage.getItem('cxaiSetting.dxsEnabled') === 'true';
        var _hasAI = cxai_buildRetrySequence(_cfg.key, _cfg.model).some(function (item) {
            var provider = cxai_findProviderByKey(item.key);
            return !!cxai_getRequestApiKey(item.key, provider, _cfg);
        });
        // 自适应参数
        var _adapt = cxaiGetModelParams(_t);
        var _reqOpts = { model: _cfg.model, temperature: _adapt.temperature, maxTokens: _adapt.maxTokens, topP: _adapt.topP };

        // 统一响应处理（内层异常直接 catch 并走 _handleError，不阻断主流程）
        // isFromBank: 题库答案不做首字母清洗（避免 "B" 被清为空）
        // rawMode: 返回原始 AI 内容，不做任何后处理（用于划词搜题等需要完整解析的场景）
        function _handleResponse(answer, isFromBank) {
            console.log('[AI智脑Pro] _handleResponse, answer=' + (typeof answer === 'string' ? answer.slice(0, 50) : JSON.stringify(answer)) + ', isFromBank=' + isFromBank);
            if (requestCompleted) {
                console.log('[AI智脑Pro] _handleResponse 因 requestCompleted=true 直接返回');
                return;
            }
            if (rawMode) {
                requestCompleted = true;
                clearTimeout(longWaitTimer);
                resolve(answer);
                return;
            }
            var _ans = typeof answer === 'string' ? answer : String(answer == null ? '' : answer);
            if (!preserveWhitespace) {
                _ans = _ans.trim();
                if (!isFromBank && !/^\s*\[/.test(_ans)) {
                    _ans = _ans.replace(/^(?:正确答案|参考答案|该题答案|答案)\s*[:：]\s*/, '');
                }
            }
            var displayAns = _ans;
            var _finalAns = _ans;

            // ★ 垃圾答案拦截：题库/AI 返回无意义文本时直接跳过
            if (!preserveWhitespace && cxaiIsGarbageAnswer(_ans, isFromBank, _t, _qOptions)) {
                console.log('[AI智脑Pro] 拦截垃圾答案(' + (isFromBank ? '题库' : 'AI') + '): "' + _ans + '"');
                if (isFromBank) {
                    // 题库返回"正确/错误"等孤词（判断题题库答案质量差，经常与正确答案相反）：
                    // AI 可用时交 AI 复核（AI 曾多次纠正题库的判断题错答），AI 不可用才直接采用题库答案
                    var _isJudgeWord = /^(正确的?|错误的?|对|错|是|否|√|×)$/i.test(String(_ans).trim());
                    if (localStorage.getItem('cxaiSetting.aiAnswerEnabled') !== 'false' && _hasAI) {
                        if (_isJudgeWord) {
                            cxai_logger('📚 题库答案(' + String(_ans).slice(0, 10) + ')交 AI 复核...', 'orange');
                        } else {
                            cxai_logger('⚠️ 题库答案(' + String(_ans).slice(0, 20) + ')不可用，转 AI 作答...', 'orange');
                        }
                        // 暂存题库答案：AI 路径全部失败时由 _doAILogic 的最终兜底使用
                        _bankJudgeFallback = { answer: _finalAns || _ans, display: displayAns };
                        _doAILogic(_cfg.key, _cfg.model);
                    } else if (_isJudgeWord && _hasQuestionBank) {
                        // AI 不可用：判断题孤词是合法答案，直接采用（题库答案总比空着强）
                        requestCompleted = true;
                        clearTimeout(longWaitTimer);
                        cxai_updateLogEntry($thinkingLog, '答案:' + displayAns + '（题库，AI未启用）', 'purple');
                        cxaiCfg._lastAnswerIsAi = false;
                        resolve(_finalAns || _ans);
                    } else {
                        // 非 AI 场景下的真垃圾：转 AI 失败兜底
                        cxai_logger('⚠️ 题库答案(' + String(_ans).slice(0, 20) + ')不可用，转 AI 作答...', 'orange');
                        if (localStorage.getItem('cxaiSetting.aiAnswerEnabled') !== 'false' && _hasAI) {
                            _doAILogic(_cfg.key, _cfg.model);
                        } else {
                            requestCompleted = true;
                            clearTimeout(longWaitTimer);
                            cxai_updateLogEntry($thinkingLog, 'AI 答题已关闭，跳过此题', 'orange');
                            reject({ 'c': 0, _aiDisabled: true });
                        }
                    }
                } else {
                    // AI 返回判断题孤词（"正确/错误/对/错"）：这是判断题的合法答案，直接采用，不浪费重试
                    if (_t === 3 && /^(正确的?|错误的?|对|错|是|否|√|×)$/i.test(String(_ans).trim())) {
                        requestCompleted = true;
                        clearTimeout(longWaitTimer);
                        cxai_updateLogEntry($thinkingLog, '答案:' + displayAns, 'purple');
                        cxaiCfg._lastAnswerIsAi = true;
                        resolve(_finalAns);
                        return;
                    }
                    // AI 返回垃圾：重试一次，而非直接放弃
                    if (retryCount < 1) {
                        cxai_updateLogEntry($thinkingLog, 'AI返回无意义答案，自动重试中...', 'orange');
                        // 不标记完成，让 cxai_getAnswer 递归重试；透传 rawMode / skipModelIdx
                        requestCompleted = true;
                        clearTimeout(longWaitTimer);
                        requestScope.schedule(function () {
                            requestScope.close();
                            cxai_getAnswer(_t, _q, retryCount + 1, rawMode, skipModelIdx).then(resolve).catch(reject);
                        }, 1500);
                    } else {
                        // 重试仍失败，放弃
                        requestCompleted = true;
                        clearTimeout(longWaitTimer);
                        cxai_updateLogEntry($thinkingLog, 'AI返回无意义答案: "' + _ans + '"，重试仍失败，跳过此题', 'red');
                        reject({ 'c': 0 });
                    }
                }
                return;
            }

            requestCompleted = true;
            clearTimeout(longWaitTimer);

            // 对于数字索引，显示选项内容而不是索引号
            var displayAns = _ans;
            if (isFromBank && /^\d+$/.test(_ans) && _qOptions) {
                var numIdx = parseInt(_ans, 10);
                if (numIdx >= 0 && numIdx < _qOptions.length) {
                    displayAns = _qOptions[numIdx] + ' (选项' + (numIdx + 1) + ')';
                }
            } else if (!isFromBank && displayAns) {
                // 清理 AI 返回的冗余格式：如 "A 1,15"、"B 2,15" 等（字母后带选项文本）
                // 只保留答案字母部分，避免显示混淆
                var _cleanM = displayAns.match(/^([A-Ga-g])\s+.+$/);
                if (_cleanM && _cleanM[1]) {
                    displayAns = _cleanM[1].toUpperCase();
                }
            }
            // ★ 题库答案标准化：纯数字索引→字母，纯字母直接使用，选项文本保持原样交给后续匹配
            var _finalAns = _ans;
            if (isFromBank) {
                if (/^\d+$/.test(_ans) && _qOptions) {
                    var _bankNumIdx = parseInt(_ans, 10);
                    if (_bankNumIdx >= 0 && _bankNumIdx < _qOptions.length) {
                        _finalAns = String.fromCharCode(65 + _bankNumIdx);
                    }
                } else if (_ans.length === 1 && /^[A-Ga-g]$/.test(_ans)) {
                    _finalAns = _ans.toUpperCase();
                }
                // 选项文本（含中文/多字母）保持原样，不提取首字母，避免 I/O、括号前缀等干扰
            }
            cxai_updateLogEntry($thinkingLog, '答案:' + displayAns, 'purple')
            cxaiCfg._lastAnswerIsAi = !isFromBank;  // 标记答案来源，决定下一题使用 aiTime 还是 bankTime
            resolve(_finalAns)
        }
    function _handleError(msg, code) {
        if (requestCompleted) return;
        // AI 全部失败时的兜底：若题库曾给出判断题答案（被送去 AI 复核），直接采用题库答案，不放弃此题
        if (_bankJudgeFallback && _bankJudgeFallback.answer) {
            requestCompleted = true;
            clearTimeout(longWaitTimer);
            cxai_updateLogEntry($thinkingLog, msg + '，采用题库答案: ' + _bankJudgeFallback.display, 'orange');
            cxaiCfg._lastAnswerIsAi = false;
            var _fb = _bankJudgeFallback.answer;
            _bankJudgeFallback = null;
            resolve(_fb);
            return;
        }
        requestCompleted = true;
        clearTimeout(longWaitTimer);
        cxai_updateLogEntry($thinkingLog, msg, 'red')
        reject({ 'c': code || 0 })
    }

        function _sendAiRequest(options) {
            if (requestCompleted || !requestScope.active()) return null;
            var handle;
            var wrapped = Object.assign({}, options);
            wrapped.timeout = Math.max(1, Math.min(120000, requestScope.remaining()));
            ['onload', 'onerror', 'ontimeout', 'onabort'].forEach(function (event) {
                var callback = options[event];
                wrapped[event] = function (value) {
                    requestScope.release(handle);
                    if (requestCompleted || !requestScope.active()) return;
                    if (callback) callback(value);
                    else if (event !== 'onload') _handleError('请求已中断，请检查后重试', 666);
                };
            });
            try {
                handle = GM_xmlhttpRequest(wrapped);
                requestScope.track(handle);
                return handle;
            } catch (error) {
                if (options.onerror) options.onerror(error);
                else _handleError('无法发起模型请求，请检查接口设置', 0);
                return null;
            }
        }

        var _aiStarted = false;
        function _doAILogic(providerKey, modelName, skipState) {
            if (_aiStarted || requestCompleted || !requestScope.active()) return;
            requestScope.usesAI = true;
            if (!requestScope.active()) return;
            _aiStarted = true;
            var fullSeq = cxai_buildRetrySequence(providerKey || _cfg.key, modelName || _cfg.model);
            var sequenceKey = fullSeq.map(function (item) { return item.key + ':' + item.model; }).join('\n');
            var startAt = Math.max(0, Math.floor(Number(skipState && typeof skipState === 'object' ? skipState.index : skipState) || 0));
            if (skipState && typeof skipState === 'object' && skipState.sequenceKey && skipState.sequenceKey !== sequenceKey) startAt = 0;
            if (startAt >= fullSeq.length) {
                _handleError(fullSeq.length ? '已尝试全部启用模型，请选择其他模型或重新搜索' : '没有可用的启用模型，请检查模型设置', 0);
                return;
            }
            var currentIdx = startAt;
            var rateRetries = Object.create(null);
            var lastFailure = '';
            function _tryNextModel() {
                if (requestCompleted || !requestScope.active()) return;
                if (currentIdx >= fullSeq.length) {
                    if (_questionVisual && _questionVisual.imageData) {
                        visualFailed(cxai_questionVisualError(lastFailure || '识图模型未能返回可靠答案，本题保留待核对'));
                        return;
                    }
                    _handleError(lastFailure || '所有启用模型均尝试失败，请检查接口和余额', 0);
                    return;
                }
                var modelIndex = currentIdx;
                var seqItem = fullSeq[modelIndex];
                var seqProvider = cxai_findProviderByKey(seqItem.key);
                if (!seqProvider || !cxai_isModelEnabled(seqItem.key, seqItem.model)) {
                    currentIdx++;
                    _tryNextModel();
                    return;
                }
                var seqApiKey = cxai_getRequestApiKey(seqItem.key, seqProvider, _cfg);
                if (!seqApiKey) {
                    currentIdx++;
                    lastFailure = '模型接口未配置 API Key，请检查设置';
                    _tryNextModel();
                    return;
                }
                var seqUrl = cxaiNormalizeEndpoint(seqProvider.endpoint);
                var visualRequest = !!(_questionVisual && _questionVisual.imageData);
                if (visualRequest) {
                    var visualConfig = { key: seqItem.key, model: seqItem.model, provider: seqProvider };
                    if (seqItem.key !== _cfg.key || seqItem.model !== _cfg.model ||
                            !cxai_visualModelCurrent(visualConfig) || !cxai_questionVisualCurrent(_questionVisual.snapshot, requestScope)) {
                        visualFailed(cxai_questionVisualError('图片题所选模型、授权或题目已变化，保留待核对'));
                        return;
                    }
                    seqUrl = cxai_visualEndpoint(seqProvider.endpoint);
                }
                var serviceKey = cxai_answerServiceKey(seqUrl);
                var cooldown = Math.max(0, (_cxaiProviderBackoff[serviceKey] || 0) - Date.now());
                if (cooldown > 0) {
                    if (cooldown >= requestScope.remaining() - 1000) {
                        currentIdx++;
                        lastFailure = '接口正在限流，等待时间超过本题剩余时限，请稍后重试';
                        _tryNextModel();
                    } else {
                        cxai_updateLogEntry($thinkingLog, '接口限流，等待 ' + Math.ceil(cooldown / 1000) + ' 秒后继续...', 'orange');
                        requestScope.schedule(_tryNextModel, cooldown);
                    }
                    return;
                }
                currentIdx++;
                var seqModel = seqItem.model;
                var modelLabel = (seqProvider.name || seqItem.key) + ' / ' + seqModel;
                var seqHeaders = { 'Content-Type': 'application/json' };
                if (seqProvider.authType === 'api-key') seqHeaders['api-key'] = seqApiKey;
                else if (seqProvider.authType === 'x-api-key') seqHeaders['x-api-key'] = seqApiKey;
                else seqHeaders.Authorization = 'Bearer ' + seqApiKey;
                var seqPayload = visualRequest ? cxai_questionVisualPrompt(_payload, _questionVisual.snapshot) : _payload;
                var seqBody = cxaiBuildRequest('openai', seqPayload, {
                    model: seqModel, temperature: _adapt.temperature, maxTokens: _adapt.maxTokens,
                    topP: _adapt.topP, rawMode: rawMode,
                    imageData: _questionVisual && _questionVisual.imageData || null
                });
                cxai_updateLogEntry($thinkingLog, '正在请求模型：' + modelLabel, 'gray');
                var seqRequest = {
                    method: 'POST', url: seqUrl, headers: seqHeaders, data: seqBody,
                    onload: function (xhr) {
                        if (visualRequest && (!cxai_questionVisualCurrent(_questionVisual.snapshot, requestScope) ||
                                !cxai_visualModelCurrent(visualConfig))) {
                            visualFailed(cxai_questionVisualError('题目已变化或识图授权已撤销，旧结果已丢弃'));
                            return;
                        }
                        if (xhr.status >= 200 && xhr.status < 300) {
                            try {
                                var result = cxaiParseResponse('openai', $.parseJSON(xhr.responseText) || {});
                                requestScope.model = { index: modelIndex, count: fullSeq.length, sequenceKey: sequenceKey,
                                    key: seqItem.key + ':' + seqModel, label: modelLabel };
                                cxai_updateLogEntry($thinkingLog, '模型 ' + modelLabel + ' 已返回答案', 'green');
                                _handleResponse(result);
                            } catch (_) {
                                lastFailure = '模型 ' + modelLabel + ' 返回格式异常，已尝试其他模型';
                                _tryNextModel();
                            }
                        } else if (xhr.status === 429) {
                            var delay = cxai_parseRetryAfter(xhr.responseHeaders, Date.now());
                            _cxaiProviderBackoff[serviceKey] = Date.now() + delay;
                            lastFailure = '接口限流，请 ' + Math.ceil(delay / 1000) + ' 秒后重试';
                            if (!rateRetries[serviceKey] && delay < requestScope.remaining() - 1000) {
                                rateRetries[serviceKey] = true;
                                currentIdx = modelIndex;
                            }
                            _tryNextModel();
                        } else {
                            lastFailure = (xhr.status === 401 || xhr.status === 403) ? 'API Key 无效或请求被拒绝，请检查模型设置' : '模型接口返回 HTTP ' + xhr.status;
                            _tryNextModel();
                        }
                    },
                    ontimeout: function () { lastFailure = '模型请求超时，已尝试其他模型'; _tryNextModel(); },
                    onerror: function () { lastFailure = '模型接口连接失败，请检查网络或接口设置'; _tryNextModel(); }
                };
                if (visualRequest) { seqRequest.anonymous = true; seqRequest.redirect = 'error'; }
                _sendAiRequest(seqRequest);
            }
            var snapshot = _visualSnapshot;
            function visualFailed(error) {
                if (requestCompleted || !requestScope.active()) return;
                var message = error && error.message || '图片题信息不完整，请手动核对';
                cxai_updateLogEntry($thinkingLog, message, 'orange');
                _bankJudgeFallback = null;
                reject(error && error._needsReview ? error : cxai_questionVisualError(message));
            }
            if (snapshot && snapshot.hasVisual) {
                var selectedModel = fullSeq[startAt];
                var selectedProvider = selectedModel && cxai_findProviderByKey(selectedModel.key);
                if (!selectedModel || selectedModel.key !== _cfg.key || selectedModel.model !== _cfg.model ||
                        !selectedProvider || !cxai_getRequestApiKey(selectedModel.key, selectedProvider, _cfg) ||
                        !cxai_visualModelCurrent({ key: selectedModel.key, model: selectedModel.model, provider: selectedProvider })) {
                    visualFailed(cxai_questionVisualError('检测到图片/图表题，请在设置中授权当前模型识图；本题保留待核对'));
                    return;
                }
                fullSeq = [selectedModel];
                currentIdx = 0;
                cxai_updateLogEntry($thinkingLog, '正在准备当前题目局部图片...', 'gray');
                cxai_prepareQuestionVisual(snapshot, requestScope).then(function (visual) {
                    if (requestCompleted || !requestScope.active()) return;
                    _questionVisual = visual;
                    _tryNextModel();
                }).catch(visualFailed);
            } else _tryNextModel();
        }

function _doRequest(url, headers, body, format) {
            _sendAiRequest({
                method: 'POST', url: url, headers: headers, data: body, timeout: 120000,
                onload: function (xhr) {
                    if (requestCompleted) return;
                    if (xhr.status === 200) {
                        try {
                            var raw = $.parseJSON(xhr.responseText) || {};
                            // 直连 Provider：统一解析
                            var result = cxaiParseResponse(format, raw);
                            _handleResponse(result);
                        } catch (e) {
                            _handleError(e.message || '响应解析失败', 0)
                        }
                    } else if (xhr.status === 401 || xhr.status == 403) {
                        _handleError('API Key无效或请求被拒绝', xhr.status)
                    } else if (xhr.status === 429) {
                        _handleError('请求过于频繁，请稍后再试', 403)
                    } else if (xhr.status === 500) {
                        _handleError('服务器压力过大,请稍后重试', 500)
                    } else {
                        try {
                            var errObj = $.parseJSON(xhr.responseText) || {};
                            _handleError(errObj.error ? (errObj.error.message || errObj.error.msg) : ('请求异常(HTTP ' + xhr.status + ')'), xhr.status)
                        } catch (e) {
                            _handleError('请求异常(HTTP ' + xhr.status + ')', xhr.status)
                        }
                    }
                },
                ontimeout: function () {
                    if (requestCompleted) return;
                    _handleError('请求超时，请检查网络或稍后重试', 666)
                }
            });
        }

        // ★ 优先查题库，题库全部未命中才走 AI（串行，非并行）
        var _qText = _display;
        var _qOptions = [];
        try {
            var _parsed = JSON.parse(_payload);
            _qText = _parsed.question || _display;
            _qOptions = _parsed.options || [];
        } catch (e) { /* not JSON, use as-is */ }

        // 阶段1：先查题库（rawMode 跳过题库，直接走 AI）
        if (rawMode) {
            if (!_hasAI) {
                cxai_updateLogEntry($thinkingLog, '请先在「模型」Tab 添加模型', 'red');
                reject({ 'c': 0, _noAI: true });
                return;
            }
            _doAILogic(_cfg.key, _cfg.model, skipModelIdx);
            return;
        }

        _visualSnapshot = cxai_questionVisualSnapshot(requestScope.contextMeta, _qText, _qOptions);
        if (_visualSnapshot.hasVisual) {
            if (!cxai_questionVisualSetting('autoQuestionImage', true)) {
                var disabledVisual = cxai_answerSwitchError('autoQuestionImage', false);
                cxai_updateLogEntry($thinkingLog, disabledVisual.message, 'orange');
                reject(disabledVisual);
                return;
            }
            requestScope.visual = true;
            if (localStorage.getItem('cxaiSetting.aiAnswerEnabled') === 'false' || !_hasAI) {
                var visualError = cxai_questionVisualError('图片题无法可靠按纯文字匹配，未开启或配置识图模型，本题保留待核对');
                cxai_updateLogEntry($thinkingLog, visualError.message, 'orange');
                reject(visualError);
                return;
            }
            _doAILogic(_cfg.key, _cfg.model);
            return;
        }
        if (!_hasQuestionBank && !_hasAI) {
            cxai_updateLogEntry($thinkingLog, '请先在「模型」Tab 添加模型，或开启题库', 'red');
            reject({ c: 0 });
            return;
        }
        console.log('[AI智脑Pro] 开始查询题库...');
        cxaiQueryThirdPartyApi(_qText, _qOptions, _t, requestScope).then(function (tpAnswers) {

            console.log('[AI智脑Pro] 题库查询完成，tpAnswers:', tpAnswers, 'requestCompleted:', requestCompleted);
            if (requestCompleted || !requestScope.active()) {
                console.log('[AI智脑Pro题库] requestCompleted 已为 true，跳过处理');
                return;
            }

            var allAnswers = [];
            var n1Processed = null;
            var bankProcessed = null;

            // ★ 兼容题库链内层已验证结果（{ __bankProcessed: true, result: ... }）——外层不再重复跑匹配
            if (tpAnswers && tpAnswers.__bankProcessed) {
                bankProcessed = tpAnswers.result;
                cxai_logger('📚 ' + (tpAnswers.source || '题库') + ' 命中', 'blue');
            }
            // ★ 兼容 N1 已处理结果（{ __n1Processed: true, result: ... }）
            else if (tpAnswers && tpAnswers.__n1Processed) {
                n1Processed = tpAnswers.result;
                cxai_logger('📚 N1搜题命中', 'purple');
            } else if (tpAnswers && Array.isArray(tpAnswers)) {
                allAnswers.push.apply(allAnswers, tpAnswers);
                var _bankSource = tpAnswers.__source || '题库';
                cxai_logger('📚 ' + _bankSource + ' 命中', 'blue');
                // 在侧边栏日志中显示题库返回的原始答案，方便排查匹配问题
                var _rawAnswers = allAnswers.map(function(a) { return String(a); }).join(' | ');
                cxai_logger('   原始答案: ' + _rawAnswers.slice(0, 100), 'gray');
            }

            if (allAnswers.length === 0 && !n1Processed && bankProcessed === null) {

                // AI 答题总开关：关闭时不再 fallback AI，直接跳过
                if (localStorage.getItem('cxaiSetting.aiAnswerEnabled') === 'false') {
                    cxai_updateLogEntry($thinkingLog, '题库未命中，AI 答题已关闭，跳过此题', 'orange');
                    reject({ 'c': 0, _aiDisabled: true });
                } else {
                    _doAILogic(_cfg.key, _cfg.model);
                }

                return;

            }

            var processed = null;

            if (bankProcessed !== null && bankProcessed !== undefined) {

                // 内层题库链已验证过匹配，直接复用，避免对同一批答案跑第二遍匹配
                processed = bankProcessed;

            } else if (n1Processed !== null && n1Processed !== undefined) {

                processed = n1Processed;

            } else {

                processed = cxaiProcessBankAnswer(allAnswers, _qOptions, _t, _display);

            }

            if (processed !== null && processed !== undefined) {

                var displayAnswer = '';

                if (_t === 0 && typeof processed === 'number') {
                    // 单选题：题库返回数字索引时，直接转字母传给下游，避免下游再用 cxaiMatchByLetter 解析选项文本时误提取末尾字母
                    if (processed >= 0 && processed < (_qOptions ? _qOptions.length : 26)) {
                        displayAnswer = String.fromCharCode(65 + processed);
                    } else {
                        displayAnswer = String(processed);
                    }

                } else if (_t === 1 && Array.isArray(processed) && _qOptions) {

                    displayAnswer = processed.map(function (idx) {

                        return (idx < _qOptions.length) ? _qOptions[idx] : idx;

                    }).join(' | ');

                } else {

                    displayAnswer = String(processed);

                }

                // 在侧边栏显示最终选中的答案文本（题目原文已在上方打过，不再重复）
                cxai_logger('✅ 题库选中: ' + displayAnswer.slice(0, 50), 'green');

                _handleResponse(displayAnswer, true);

            } else {

                console.log('[AI智脑Pro题库] 答案处理后为空，转向AI');

                // AI 答题总开关：关闭时不再 fallback AI，直接跳过
                if (localStorage.getItem('cxaiSetting.aiAnswerEnabled') === 'false') {
                    cxai_updateLogEntry($thinkingLog, '题库命中但答案匹配失败，AI 答题已关闭，跳过此题', 'orange');
                    reject({ 'c': 0, _aiDisabled: true });
                } else {
                    _doAILogic(_cfg.key, _cfg.model);
                }
                // 已进入 AI 分支（或已 reject），直接结束回调，避免下方兜底再次调用 _doAILogic 造成并发双请求
                return;

            }


            console.warn('[AI智脑Pro题库] 查询异常完成，requestCompleted=' + requestCompleted);

            if (!requestCompleted) {
                // AI 答题总开关：关闭时不再 fallback AI，直接跳过
                if (localStorage.getItem('cxaiSetting.aiAnswerEnabled') === 'false') {
                    cxai_updateLogEntry($thinkingLog, '题库查询异常，AI 答题已关闭，跳过此题', 'orange');
                    reject({ 'c': 0, _aiDisabled: true });
                } else {
                    _doAILogic(_cfg.key, _cfg.model);
                }
            }

        });


        }, _waitMs);
    })
}


// ═══════════════════════════════════════════════════════════════════════════════
//  § 12. 工具函数
//  任务切换、字符串清洗、字体解密、粘贴绕过
// ═══════════════════════════════════════════════════════════════════════════════

var _cxaiDesktopSkipped = 0;
function cxai_doWork(index, doms, dom, taskScope) {
    if (taskScope && !taskScope.active()) return;
    var doc = cxai_getAccessibleWorkDocument(dom);
    if (!doc) { cxai_logger('测验框架无法访问，已保留任务；请检查页面后重试', 'red'); return; }
    $frame_c = $(doc);
    var TiMuList = $frame_c.find('.CeYan .TiMu');
    if (!TiMuList.length) { cxai_logger('测验题目尚未加载，未执行答题或提交；请检查后重试', 'red'); return; }
    $subBtn = $frame_c.find('.ZY_sub .btnSubmit');
    $saveBtn = $frame_c.find('.ZY_sub .btnSave');
    if (taskScope) { TiMuList._cxaiTaskScope = taskScope; TiMuList._cxaiWorkDoc = doc; TiMuList._cxaiWorkFrame = cxai_getOwnerWorkFrame(doc); }
    _cxaiDesktopSkipped = 0;
    _cxaiAutoSubmitBlocked = false;
    _cxaiWriteVerificationFailed = false;
    _cxaiChapterReviewPending = false;
    cxai_startDoWork(index, doms, 0, TiMuList);
}


function cxai_startDoWork(index, doms, c, TiMuList) {
    var taskScope = TiMuList._cxaiTaskScope;
    if (taskScope && (!taskScope.active() || !cxai_chapterWorkDocCurrent(TiMuList._cxaiWorkDoc, TiMuList._cxaiWorkFrame))) return;
    if (cxai_isPaused()) {
        if (!_cxaiPauseMsgShown) { cxai_logger('⏸ 任务已暂停，5 秒后继续下一题...', 'warn'); _cxaiPauseMsgShown = true; }
        setTimeout(() => { cxai_startDoWork(index, doms, c, TiMuList) }, 5000);
        return;
    }
    if (c === TiMuList.length) {
        var workDoc = TiMuList[0] && TiMuList[0].ownerDocument || $frame_c[0];
        cxai_finishChapterQuiz({
            document: workDoc,
            frame: cxai_getOwnerWorkFrame(workDoc),
            saveButton: $saveBtn, submitButton: $subBtn,
            skipped: _cxaiDesktopSkipped, taskScope: taskScope,
            onComplete: function () { if (taskScope && taskScope.active()) cxai_switchMission(taskScope.task, taskScope); },
            onDraft: function () {
                if (taskScope && taskScope.active()) {
                    if (localStorage.getItem('cxaiSetting.sub') === 'true') taskScope.cancel('work_retained');
                    else cxai_switchMission(taskScope.task, taskScope);
                }
            }
        }).then(function (confirmed) {
            if (!confirmed && taskScope && taskScope.active()) taskScope.cancel('work_retained');
        });
        return;
    }
    if (cxai_handleAdvancedQuestion($(TiMuList[c]), { index: c, total: TiMuList.length }, function () {
        setTimeout(function () { cxai_startDoWork(index, doms, c + 1, TiMuList); }, cxaiCfg.time);
    })) return;
    let questionFull = $(TiMuList[c]).find('.Zy_TItle.clearfix > div').html() || ''
    questionFull = cxai_tidyQuestion(questionFull).replace(/<span.*?>.*?<\/span>/g, "");
    let _question = cxai_tidyQuestion(questionFull)
    let _questionImages = cxaiExtractImages(questionFull)
    if (_questionImages.length > 0) { cxai_logger('检测到题目包含 ' + _questionImages.length + ' 张图片', 'blue') }
    var desktopTypeInfo = cxai_getExamPreviewType($(TiMuList[c]));
    let typeName = desktopTypeInfo.typeName;
    let _TimuType = desktopTypeInfo.type;
    cxai_trackQuestion({ index: c, total: TiMuList.length, typeName: typeName, questionText: _question }, TiMuList[c]);
    let _a = []
    let _answerTmpArr

    // 如果题型不在预设类型中，根据DOM结构自动识别题型
    if (_TimuType === undefined) {
        cxai_logger('未知题型: ' + typeName + '，尝试自动识别', 'blue');

        // 检查是否有选择题特征
        let choiceList = $(TiMuList[c]).find('.Zy_ulTop li');
        if (choiceList && choiceList.length > 0) {
            // 检查是否为判断题
            if (choiceList.length === 2 &&
                ($(choiceList[0]).text().includes('对') || $(choiceList[0]).text().includes('√')) &&
                ($(choiceList[1]).text().includes('错') || $(choiceList[1]).text().includes('×'))) {
                _TimuType = 3; // 判断题
                cxai_logger('自动识别为判断题', 'green');
            }
            // 检查是否为选择题
            else {
                // 默认为单选题，后续可根据页面特征判断是否为多选题
                _TimuType = 0;
                cxai_logger('自动识别为单选题', 'green');
            }
        }
        // 检查是否有填空题特征
        else {
            let fillBlankList = $(TiMuList[c]).find('.Zy_ulTk .XztiHover1');
            if (fillBlankList && fillBlankList.length > 0) {
                _TimuType = 2; // 填空题
                cxai_logger('自动识别为填空题', 'green');
            } else {
                // 检查是否有富文本编辑器
                let editorList = $(TiMuList[c]).find('.edui-editor');
                if (editorList && editorList.length > 0) {
                    _TimuType = 4; // 简答题
                    cxai_logger('检测到富文本编辑器，识别为简答题', 'green');
                } else {
                    // 默认当作简答题处理
                    _TimuType = 4;
                    cxai_logger('无法准确判断题型，按简答题处理', 'blue');
                }
            }
        }
    }

    switch (_TimuType) {
        case 0: {
            cxai_runChoiceQuestion($(TiMuList[c]).find('.Zy_ulTop li a'), {
                node: TiMuList[c], question: _question, type: 0, stopOnFailure: true, continueOnReview: true, title: $(TiMuList[c]).find('.Zy_TItle.clearfix > div').first(),
                next: function () { cxai_startDoWork(index, doms, c + 1, TiMuList); },
                retry: function () { cxai_startDoWork(index, doms, c, TiMuList); }
            });
            break;
        }
        case 1: {
            cxai_runChoiceQuestion($(TiMuList[c]).find('.Zy_ulTop li a'), {
                node: TiMuList[c], question: _question, type: 1, stopOnFailure: true, continueOnReview: true, title: $(TiMuList[c]).find('.Zy_TItle.clearfix > div').first(),
                next: function () { cxai_startDoWork(index, doms, c + 1, TiMuList); },
                retry: function () { cxai_startDoWork(index, doms, c, TiMuList); }
            });
            break;
        }
        case 2: {
            var desktopTargets = cxai_makeDesktopFillTargets($(TiMuList[c]).find('.Zy_ulTk .XztiHover1'));
            if (!desktopTargets.length) {
                cxai_markQuestionFailed('未找到填空编辑器，请手动核对');
                setTimeout(function () { cxai_startDoWork(index, doms, c + 1, TiMuList); }, cxaiCfg.time);
                break;
            }
            if (!cxai_isRedoMode() && cxai_fillFieldsComplete(desktopTargets)) {
                setTimeout(function () { cxai_startDoWork(index, doms, c + 1, TiMuList); }, 30);
                break;
            }
            _question = cxai_buildPrompt({ type: '填空题', question: _question, blank_count: desktopTargets.length });
            cxai_getAnswer(_TimuType, _question).then(async function (answer) {
                await cxai_writeFillAnswers(answer, desktopTargets);
                cxai_logger('填空写入已核对，准备下一题', 'green');
                setTimeout(function () { cxai_startDoWork(index, doms, c + 1, TiMuList); }, cxaiCfg.time);
            }).catch(function (error) {
                if (error && error._paused) { setTimeout(function () { cxai_startDoWork(index, doms, c, TiMuList); }, 5000); return; }
                if (error && error._cancelled && !error._needsReview) return;
                cxai_markQuestionFailed(error && error.message || '填空未完成，请手动核对', error);
                if (error && error._writeVerificationFailed) return;
                setTimeout(function () { cxai_startDoWork(index, doms, c + 1, TiMuList); }, cxaiCfg.time);
            });
            break;
        }
        case 3: {
            cxai_runChoiceQuestion($(TiMuList[c]).find('.Zy_ulTop li a'), {
                node: TiMuList[c], question: _question, type: 3, stopOnFailure: true, continueOnReview: true, title: $(TiMuList[c]).find('.Zy_TItle.clearfix > div').first(),
                next: function () { cxai_startDoWork(index, doms, c + 1, TiMuList); },
                retry: function () { cxai_startDoWork(index, doms, c, TiMuList); }
            });
            break;
        }
        case 4: {
            var textTargets = cxai_makeDesktopFillTargets($(TiMuList[c]).find('.Zy_ulTk .XztiHover1'));
            if (!textTargets.length) {
                cxai_markQuestionFailed('未找到文本答案编辑器，请手动核对');
                setTimeout(function () { cxai_startDoWork(index, doms, c + 1, TiMuList); }, cxaiCfg.time);
                break;
            }
            if (!cxai_isRedoMode() && cxai_fillFieldsComplete(textTargets)) {
                setTimeout(function () { cxai_startDoWork(index, doms, c + 1, TiMuList); }, 30);
                break;
            }
            var textPrompt = cxai_buildPrompt({ type: '简答题', question: _question,
                answer_format: textTargets.length > 1 ? '按输入区域顺序返回恰好' + textTargets.length + '项的JSON字符串数组，保留完整回答' : '完整回答题目要求，保留必要步骤' });
            cxai_getAnswer(_TimuType, textPrompt).then(async function (answer) {
                await cxai_writeFillAnswers(textTargets.length === 1 ? [String(answer)] : answer, textTargets);
                cxai_logger('文本答案写入已核对，准备下一题', 'green');
                setTimeout(function () { cxai_startDoWork(index, doms, c + 1, TiMuList); }, cxaiCfg.time);
            }).catch(function (error) {
                if (error && error._paused) { setTimeout(function () { cxai_startDoWork(index, doms, c, TiMuList); }, 5000); return; }
                if (error && error._cancelled && !error._needsReview) return;
                cxai_markQuestionFailed(error && error.message || '文本题未完成，请手动核对', error);
                if (!(error && error._writeVerificationFailed)) setTimeout(function () { cxai_startDoWork(index, doms, c + 1, TiMuList); }, cxaiCfg.time);
            });
            break;
        }
        default:
            cxai_markQuestionFailed('未找到该题型的可核对控件，请手动作答');
            break;
    }
}


// 主模块与划词模块共享沙箱闭包，不在网页 window 上注册请求入口。
cxaiPrivateBridge.getAnswer = cxai_getAnswer;
cxaiPrivateBridge.alert = cxaiAlert;


// 通用文字规范化（全角→半角、引号统一、句号替换、去末尾标点、合并空白）
// 与常见题库 formatString 对齐，提升题库匹配率

})();
} catch(e) { console.warn('[AI智脑Pro] 主脚本异常已捕获:', e.message); }

// ===== 自动更新检查（脚本顶层，独立于主 IIFE，不受崩溃影响） =====
var _CXAI_UPDATE_URL = 'https://raw.githubusercontent.com/Z-Fovik-RT/chaoxing-ai/main/chaoxing-ai.user.js';
var _CXAI_CUR_VER = (typeof GM_info !== 'undefined' && GM_info.script) ? GM_info.script.version : '1.4.13';
var _CXAI_CHECK_INTERVAL = 24 * 3600 * 1000; // 24小时

function _cxaiSemverCompare(a, b) {
    var pa = a.split('.'), pb = b.split('.');
    for (var i = 0; i < Math.max(pa.length, pb.length); i++) {
        var na = parseInt(pa[i] || '0', 10), nb = parseInt(pb[i] || '0', 10);
        if (na > nb) return 1;
        if (na < nb) return -1;
    }
    return 0;
}

function cxai_checkUpdate(force, onComplete) {
    // 用 localStorage 做跨 iframe/标签页共享锁（15秒，覆盖请求超时）
    var lockKey = 'cxaiSetting._updateLock';
    var now = Date.now();
    var lockTime = parseInt(localStorage.getItem(lockKey) || '0', 10);
    if (now - lockTime < 15000) {
        // 锁拦截：2秒内静默（说明上一个请求正在进行，等待即可）
        // 超过2秒才提示（可能上一个请求卡住了）
        if (now - lockTime > 2000) {
            if (typeof onComplete === 'function') onComplete(false, null, '正在检查中，请稍候');
        }
        return;
    }
    localStorage.setItem(lockKey, String(now));

    var last = parseInt(localStorage.getItem('cxaiSetting.lastUpdateCheck') || '0', 10);
    if (!force && (now - last) < _CXAI_CHECK_INTERVAL) {
        localStorage.removeItem(lockKey);
        return;
    }
    localStorage.setItem('cxaiSetting.lastUpdateCheck', String(now));

    function _releaseLock() { try { localStorage.removeItem(lockKey); } catch(e) {} }

    GM_xmlhttpRequest({
        method: 'GET',
        url: _CXAI_UPDATE_URL,
        timeout: 15000,
        onload: function(r) {
            try {
                if (r.status < 200 || r.status >= 300) {
                    if (typeof onComplete === 'function') onComplete(false, null, 'HTTP ' + r.status);
                    return;
                }
                var m = r.responseText.match(/\/\/ @version\s+([0-9]+(?:\.[0-9]+)+(?:[-+][0-9A-Za-z.-]+)?)(?=\s|$)/);
                if (!m) {
                    if (typeof onComplete === 'function') onComplete(false, null, '无法解析版本');
                    return;
                }
                var remote = m[1];
                if (_cxaiSemverCompare(remote, _CXAI_CUR_VER) > 0) {
                    cxai_showUpdateDialog(remote);
                    if (typeof onComplete === 'function') onComplete(true, remote);
                } else {
                    if (typeof onComplete === 'function') onComplete(false, remote);
                }
            } finally {
                _releaseLock();
            }
        },
        onerror: function(err) {
            try {
                if (typeof onComplete === 'function') onComplete(false, null, '网络错误');
            } finally {
                _releaseLock();
            }
        },
        ontimeout: function() {
            try {
                if (typeof onComplete === 'function') onComplete(false, null, '请求超时');
            } finally {
                _releaseLock();
            }
        }
    });
}

function cxai_showUpdateDialog(remoteVer) {
    if (typeof Swal !== 'undefined' && Swal.isVisible()) return;
    if (typeof Swal === 'undefined') {
        // Swal 不可用时 fallback 到简单弹窗
        if (confirm('[AI智脑Pro] 发现新版本 ' + remoteVer + '（当前 ' + _CXAI_CUR_VER + '），是否前往更新？')) {
            GM_openInTab(_CXAI_UPDATE_URL, { active: true });
        }
        return;
    }
    cxai_privateAlert({
        title: '发现新版本',
        html: '<div style="text-align:left;padding:0 4px;">' +
              '<p style="margin:4px 0;font-size:14px;color:#555;">当前版本：<b>' + _CXAI_CUR_VER + '</b></p>' +
              '<p style="margin:4px 0;font-size:14px;color:#555;">最新版本：<b style="color:#4CAF50;">' + remoteVer + '</b></p>' +
              '<p style="font-size:12px;color:#999;margin-top:8px;">建议更新以获取最新功能与修复</p>' +
              '</div>',
        icon: 'info',
        showCancel: true,
        confirmText: '立即更新',
        cancelText: '稍后提醒',
        confirmColor: '#4CAF50'
    }).then(function(res) {
        if (res) {
            GM_openInTab(_CXAI_UPDATE_URL, { active: true });
        }
    });
}

cxaiPrivateBridge.checkUpdate = cxai_checkUpdate;
cxaiPrivateBridge.version = _CXAI_CUR_VER;

// 仅在顶层窗口自动检查更新
try {
    var _isTopForUpdate = (typeof top === 'undefined') || (top === window);
    if (_isTopForUpdate) cxai_checkUpdate(false);
} catch(e) {}

GM_registerMenuCommand("检查更新", function() {
    var _curVer = cxaiPrivateBridge.version || '未知';
    cxai_checkUpdate(true, function(hasUpdate, remoteVer, errMsg) {
        if (hasUpdate) return; // cxai_showUpdateDialog 已弹出
        if (errMsg) {
            cxai_privateAlert({ title: '检查更新失败', text: errMsg + '（GitHub 在国内访问不稳定）', icon: 'error', confirmColor: '#e74c3c' });
        } else {
            cxai_privateAlert({ title: '已是最新版本', text: '当前版本 ' + _curVer + '（最新 ' + remoteVer + '）', icon: 'success', confirmColor: '#4CAF50' });
        }
    });
});


// AI 智脑 Pro x 划词搜题 + 截图搜题（独立模块）
// =============================================
try { (function() {
    "use strict";
    var _isTop2 = (typeof top === 'undefined') || (top === window);
    if (_isTop2 && typeof cxaiPrivateBridge.getAnswer === 'function') {
        console.log('[AI智脑Pro] 划词搜题模块：私有 AI 通道已就绪');
    }
    const KEY = "hc3_config";
    const TH_VERSION = "3.0.3";
    const DEFAULTS = {
        auto_search: false,
        cut_search: true,
        remove_limit: true,
        fixed_modal: true,
        out_iframe: true,
        auto_close: true
    };
    function load() {
        let saved = {};
        try {
            saved = JSON.parse(GM_getValue(KEY) || "{}");
        } catch (e) { console.warn("[AI智脑Pro] 异常:", e && e.message || 'error'); }
        const old = GM_getValue("defaultConfig");
        if (old !== undefined) {
            try {
                saved = Object.assign({}, JSON.parse(old), saved);
            } catch (e) { console.warn("[AI智脑Pro] 异常:", e && e.message || 'error'); }
            GM_deleteValue("defaultConfig");
        }
        const cfg = {};
        for (const k in DEFAULTS) { if (!DEFAULTS.hasOwnProperty(k)) continue; cfg[k] = typeof saved[k] === "boolean" ? saved[k] : DEFAULTS[k]; }
        return cfg;
    }
    const config = load();
    GM_setValue(KEY, JSON.stringify(config));
    let _cxaiCancelCutSearch = null;
    function setConfig(key, value, persist) {
        config[key] = value;
        if (key === "cut_search" && !value && _cxaiCancelCutSearch) _cxaiCancelCutSearch();
        if (persist !== false) GM_setValue(KEY, JSON.stringify(config));
    }
    const POS_KEY = "hc3_lock_pos";
    const lockPos = {
        get() {
            try {
                return JSON.parse(GM_getValue(POS_KEY) || "null");
            } catch (e) {
                return null;
            }
        },
        set(p) {
            GM_setValue(POS_KEY, JSON.stringify(p));
        },
        clear() {
            GM_deleteValue(POS_KEY);
        }
    };
    const auth = {
        token() {
            return typeof GM_getValue("token") === "string" ? GM_getValue("token") : "";
        },
        name() {
            return GM_getValue("id") || "";
        },
        uid() {
            return GM_getValue("uid") || "";
        },
        save(token, name, uid) {
            GM_setValue("token", token);
            GM_setValue("id", name || "");
            if (uid !== undefined) GM_setValue("uid", uid || "");
        },
        clear() {
            GM_setValue("token", "");
            GM_setValue("id", "");
            GM_setValue("uid", "");
        }
    };
    const BASE = "https://platform.itihey.com";
    function NeedLoginError() {
        this.name = "NeedLoginError";
        this.message = "请先登录";
    }
    NeedLoginError.prototype = Object.create(Error.prototype);
    function request(opt) {
        return new Promise(function(resolve, reject) {
            const headers = {
                "Content-Type": "application/json;charset=utf-8",
                Version: TH_VERSION
            };
            const token = auth.token();
            if (token) headers["Authorization"] = "Bearer " + token;
            GM_xmlhttpRequest({
                method: opt.method || "GET",
                url: opt.url,
                headers: headers,
                data: opt.body === undefined ? undefined : JSON.stringify(opt.body),
                timeout: 15e3,
                onload(r) {
                    if (r.status === 401) return reject(new NeedLoginError());
                    let data = null;
                    try {
                        data = JSON.parse(r.responseText);
                    } catch (e) { console.warn("[AI智脑Pro] 异常:", e && e.message || 'error'); }
                    if (r.status >= 400 || data === null) return reject(new Error("请求失败(" + r.status + ")，请稍后重试"));
                    resolve(data);
                },
                onerror() {
                    reject(new Error("网络错误，请稍后重试"));
                },
                ontimeout() {
                    reject(new Error("请求超时，请稍后重试"));
                }
            });
        });
    }
    const api = {
        queryAnswer(word) {
            return request({
                method: "POST",
                url: BASE + "/consumer/ws/huaci",
                body: {
                    word: word
                }
            });
        },
        getPayUrl(checkIndex) {
            return request({
                url: BASE + "/consumer/ws/pay?checkIndex=" + checkIndex + "&source=script"
            });
        },
        unlockLimit() {
            return request({
                method: "POST",
                url: BASE + "/consumer/ws/unlock"
            });
        },
        loginQR() {
            return request({
                url: BASE + "/consumer/wechat/qrcode"
            });
        },
        loginCheck(id) {
            return request({
                url: BASE + "/consumer/wechat/check?id=" + encodeURIComponent(id)
            });
        },
        profile() {
            return request({
                url: BASE + "/consumer/profile"
            });
        },
        payStatus(orderNo) {
            return request({
                url: BASE + "/consumer/pay/status?order_no=" + encodeURIComponent(orderNo)
            });
        }
    };
    function ocrBase64(base64, signal) {
        return new Promise(function(resolve, reject) {
            let handle;
            let done = false;
            function finish(error, value) {
                if (done) return;
                done = true;
                if (signal) signal.removeEventListener("abort", cancel);
                if (error) reject(error); else resolve(value);
            }
            function cancel() {
                const error = new Error("截图搜题已取消");
                error._cancelled = true;
                finish(error);
                if (handle && typeof handle.abort === "function") handle.abort();
            }
            if (signal && signal.aborted) { cancel(); return; }
            if (signal) signal.addEventListener("abort", cancel, { once: true });
            handle = GM_xmlhttpRequest({
                method: "POST",
                url: "https://appwk.baidu.com/naapi/api/totxt",
                headers: {
                    "Content-type": "application/x-www-form-urlencoded"
                },
                responseType: "json",
                timeout: 15000,
                data: "image=" + encodeURIComponent(base64),
                onload(r) {
                    try {
                        finish(null, r.response.words_result.map(function(i) {
                            return i.words;
                        }).join(""));
                    } catch (e) {
                        finish(null, "");
                    }
                },
                onerror() {
                    finish(new Error("OCR 请求失败"));
                },
                ontimeout() {
                    finish(new Error("OCR 请求超时"));
                }
            });
            if (signal && signal.aborted && handle && typeof handle.abort === "function") handle.abort();
        });
    }
    const PANEL_CSS = `
:host { all: initial; }
* { box-sizing: border-box; margin: 0; padding: 0;
    font-family: -apple-system,'PingFang SC','Hiragino Sans GB','Microsoft YaHei',sans-serif; }
.panel { width: 400px; background: #fff; border: 1px solid #e3e6f0; border-radius: 12px;
    box-shadow: 0 16px 100px rgba(0,0,0,.2), 0 4px 16px rgba(0,0,0,.08); overflow: hidden;
    font-size: 14px; color: #333;
    transform: scale(.92); opacity: 0;
    transition: transform .12s ease-out, opacity .12s ease-out; }
.panel.in { transform: scale(1); opacity: 1; }
.hd { display: flex; align-items: center; gap: 6px; padding: 8px 12px; background: #f6f8fa;
    border-bottom: 1px solid #eef0f4; cursor: move; user-select: none; font-size: 13px; color: #586069; }
.hd .logo { width: 18px; height: 18px; border-radius: 50%; flex: none; }
.hd .title { font-weight: 600; color: #527aef; cursor: pointer; }
.hd .sp { flex: 1; }
.hd button { all: unset; cursor: pointer; padding: 2px 8px; border-radius: 4px; font-size: 13px; color: #586069; }
.hd button:hover { background: rgba(27,31,35,.08); }
.hd .lock { padding: 3px 6px; opacity: .35; }
.hd .lock:hover { opacity: .7; }
.hd .lock svg { width: 14px; height: 14px; display: block; fill: currentColor; }
.hd .lock .i-on { display: none; }
.hd .lock.on { opacity: 1; color: #527aef; }
.hd .lock.on .i-on { display: block; }
.hd .lock.on .i-off { display: none; }
.hd .close { font-size: 16px; line-height: 1; }
.bd { max-height: 480px; overflow-y: auto; padding: 14px 15px; background: #fff; }
.bd::-webkit-scrollbar { width: 6px; }
.bd::-webkit-scrollbar-thumb { background: #d8dce6; border-radius: 3px; }
.bd::-webkit-scrollbar-thumb:hover { background: #c2c8d6; }

/* 搜索区：v2 原版布局——灰底圆角输入框 + 整宽蓝色按钮 */
.searchbar { margin-bottom: 12px; }
.searchbar textarea { display: block; width: 100%; resize: vertical; min-height: 76px; max-height: 160px;
    padding: 8px 10px; border: 1px solid transparent; border-radius: 10px; outline: none;
    font-size: 14px; line-height: 1.6; color: #333; background: #f5f6fa;
    transition: border-color .15s, box-shadow .15s; }
.searchbar textarea:focus { border-color: #527aef; box-shadow: 0 0 0 2px rgba(82,122,239,.15); background: #fff; }
.searchbar .btn { margin-top: 8px; width: 100%; }
.btn { all: unset; display: block; cursor: pointer; padding: 8px 0; border-radius: 8px;
    font-size: 15px; background: #527aef; color: #f0f8ff; text-align: center;
    transition: background .12s; }
.btn:hover { background: #4169e0; }
.btn:active { background: rgba(56,97,214,.9); }
.btn.ghost { background: #fff; color: #527aef; border: 1px solid #527aef; }
.btn.ghost:hover { background: #f0f4fe; }
.btn.block { margin: 8px auto 0; width: auto; min-width: 160px; padding: 8px 18px; }

/* 结果卡片：v2 原版「题目一」标题 + 蓝色渐变下划线条 */
.item { background: #fff; border: 1px solid #f0f1f5; border-radius: 10px;
    padding: 12px 14px 4px; margin-bottom: 12px;
    transition: box-shadow .15s, border-color .15s; }
.item:hover { border-color: #dfe6fa; box-shadow: 0 4px 14px rgba(82,122,239,.08); }
.item .ttl-row { display: flex; align-items: baseline; gap: 8px; }
.item .ttl { color: #222; font-size: 16px; font-weight: 600; line-height: 22px; white-space: nowrap; }
.item .ttl .bar { display: block; margin-top: -7px; width: 24px; height: 6px; border-radius: 3px;
    background: linear-gradient(90deg, rgba(82,122,239,0) 0%, #527aef 100%); }
.item .badge { font-size: 11px; color: #527aef; background: #eef2fe;
    border-radius: 3px; padding: 1px 6px; white-space: nowrap; }
.item .q { margin: 10px 1px 0; font-size: 14px; line-height: 1.6; color: #666;
    white-space: pre-wrap; word-wrap: break-word; }
.item .opt { margin: 4px 1px 0; font-size: 14px; line-height: 1.6; color: #666; }
.item .opt.hit { color: #527aef; font-weight: 600; }
.item .ans-hd { display: flex; align-items: center; gap: 5px; margin-top: 10px;
    padding: 10px 1px 8px; color: #222; font-size: 14px; font-weight: 500;
    border-top: 1px solid #f5f5f5; }
.item .ans-hd svg { width: 14px; height: 14px; flex: none; }
.item .ans { margin: 0 1px 12px; padding: 10px 14px; font-size: 14px; line-height: 1.6;
    color: #666; background: #f5f6fa; border-radius: 6px;
    white-space: pre-wrap; word-wrap: break-word; }
.item .ans b { color: #527aef; font-weight: 600; }
.empty { text-align: center; color: #9ca3af; padding: 34px 0 30px; font-size: 13px; line-height: 2; }

/* 居中提示/二维码/加载 */
.center { text-align: center; padding: 14px 6px; }
.center .tip { font-size: 13px; color: #586069; line-height: 1.8; margin-bottom: 8px; }
.center .qr { width: 190px; height: 190px; border: 1px solid #eef0f4; border-radius: 8px; }
.center .sub { font-size: 12px; color: #9ca3af; margin-top: 6px; }
.center .amount { font-size: 20px; font-weight: 700; color: #527aef; margin: 4px 0; }
.spin { display: inline-block; width: 18px; height: 18px; border-radius: 50%; margin: 24px auto;
    border: 2px solid #527aef; border-color: #527aef transparent #527aef transparent;
    animation: hcspin 1.2s linear infinite; }
@keyframes hcspin { to { transform: rotate(360deg); } }

/* 套餐 */
.plans { display: flex; gap: 8px; margin-top: 10px; }
.plan { flex: 1; border: 1px solid #e3e6f0; border-radius: 8px; padding: 10px 4px; cursor: pointer;
    text-align: center; transition: border-color .12s, background .12s, box-shadow .12s; }
.plan:hover { border-color: #527aef; background: #f0f4fe; box-shadow: 0 2px 8px rgba(82,122,239,.12); }
.plan .nm { font-size: 12px; color: #586069; }
.plan .pr { font-size: 17px; font-weight: 700; color: #527aef; margin-top: 2px; }

/* 设置 */
.setting-row { display: flex; align-items: flex-start; gap: 8px; padding: 9px 2px; border-bottom: 1px solid #f3f4f8; cursor: pointer; }
.setting-row:last-child { border-bottom: none; }
.setting-row input { margin-top: 3px; accent-color: #527aef; }
.setting-row .nm { font-size: 13px; color: #24292e; }
.setting-row .desc { font-size: 12px; color: #9ca3af; line-height: 1.5; margin-top: 2px; }
.setting-row .desc em { color: #d73a49; font-style: normal; }
.account-row { display: flex; align-items: center; justify-content: space-between;
    margin-top: 8px; padding: 12px 2px 4px; border-top: 1px solid #f3f4f8;
    font-size: 13px; color: #24292e; }
.account-row .uid { color: #9ca3af; font-size: 12px; margin-left: 8px; user-select: text; }
.link-btn { all: unset; cursor: pointer; font-size: 13px; color: #527aef; padding: 2px 6px; border-radius: 4px; }
.link-btn:hover { background: #f0f4fe; }

/* ===== 暗色主题 ===== */
:host([data-theme="dark"]) .panel, .panel.dark { background: #1a1b2e; border-color: #2a2d42; color: #e2e8f0; }
:host([data-theme="dark"]) .hd, .panel.dark .hd { background: #151628; border-bottom-color: #2a2d42; color: #94a3b8; }
:host([data-theme="dark"]) .hd .title, .panel.dark .hd .title { color: #818cf8; }
:host([data-theme="dark"]) .hd button, .panel.dark .hd button { color: #94a3b8; }
:host([data-theme="dark"]) .hd button:hover, .panel.dark .hd button:hover { background: rgba(255,255,255,.06); }
:host([data-theme="dark"]) .bd, .panel.dark .bd { background: #1a1b2e; color: #e2e8f0; }
:host([data-theme="dark"]) .bd::-webkit-scrollbar-thumb, .panel.dark .bd::-webkit-scrollbar-thumb { background: #3a3d52; }
:host([data-theme="dark"]) .searchbar textarea, .panel.dark .searchbar textarea { background: #232540; color: #e2e8f0; border-color: #2a2d42; }
:host([data-theme="dark"]) .searchbar textarea:focus, .panel.dark .searchbar textarea:focus { border-color: #818cf8; background: #1f2138; }
:host([data-theme="dark"]) .item, .panel.dark .item { background: #1f2138; border-color: #2a2d42; }
:host([data-theme="dark"]) .item:hover, .panel.dark .item:hover { border-color: #3a3d52; box-shadow: 0 4px 14px rgba(129,140,248,.08); }
:host([data-theme="dark"]) .item .ttl, .panel.dark .item .ttl { color: #e2e8f0; }
:host([data-theme="dark"]) .item .q, .panel.dark .item .q, :host([data-theme="dark"]) .item .opt, .panel.dark .item .opt { color: #94a3b8; }
:host([data-theme="dark"]) .item .opt.hit, .panel.dark .item .opt.hit { color: #818cf8; }
:host([data-theme="dark"]) .item .ans-hd, .panel.dark .item .ans-hd { color: #e2e8f0; border-top-color: #2a2d42; }
:host([data-theme="dark"]) .item .ans, .panel.dark .item .ans { background: #232540; color: #94a3b8; }
:host([data-theme="dark"]) .item .ans b, .panel.dark .item .ans b { color: #818cf8; }
:host([data-theme="dark"]) .item .badge, .panel.dark .item .badge { color: #818cf8; background: rgba(129,140,248,.12); }
:host([data-theme="dark"]) .empty, .panel.dark .empty { color: #64748b; }
:host([data-theme="dark"]) .center .tip, .panel.dark .center .tip { color: #94a3b8; }
:host([data-theme="dark"]) .center .qr, .panel.dark .center .qr { border-color: #2a2d42; }
:host([data-theme="dark"]) .center .amount, .panel.dark .center .amount { color: #818cf8; }
:host([data-theme="dark"]) .spin, .panel.dark .spin { border-color: #818cf8 transparent #818cf8 transparent; }
:host([data-theme="dark"]) .setting-row, .panel.dark .setting-row { border-bottom-color: #2a2d42; }
:host([data-theme="dark"]) .setting-row .nm, .panel.dark .setting-row .nm { color: #e2e8f0; }
:host([data-theme="dark"]) .setting-row .desc, .panel.dark .setting-row .desc { color: #64748b; }
:host([data-theme="dark"]) .account-row, .panel.dark .account-row { border-top-color: #2a2d42; color: #e2e8f0; }
:host([data-theme="dark"]) .account-row .uid, .panel.dark .account-row .uid { color: #64748b; }
:host([data-theme="dark"]) .link-btn, .panel.dark .link-btn { color: #818cf8; }
:host([data-theme="dark"]) .link-btn:hover, .panel.dark .link-btn:hover { background: rgba(129,140,248,.1); }
`;
    const LOGO = "data:image/webp;base64,UklGRp4+AABXRUJQVlA4WAoAAAAQAAAA/wMA/wMAQUxQSFIWAAABHMVt2zjS/nOnXnlHxATwkeqM6RaLYJHGOXJM0TzHHo7hesavMjtni1NWsVqr0qsCyGd6w////Nv+/+6vpIhZZrWypranzGYxo+Zc29a22u3xrjLXdpvaDKugXONXXq/72bc6XO8nnhExAdRua1vmNPcYMXSI4+4WVnH3JDjUi7u7u7tbvUXq7u7eFHcnwYnLJITMzP0T7uvqp4iYAHH87/jf8b/jf8f/jv8d/zv+d/zv+N/xv+N/x/+O/x3/O/53/O/43/G/43/H/47/Hf87/nf87/jf8b/jf8f/jv8dAZeOafNGx76jJkyftXD56l82bN8bf/J8wrWM+7mqufczriWcPxm/d9uGX1YvXzBr+oRhfT97vU3NUuYrqu6T73QdOHXp+gMJ9/R/9O6V/euWTBnQ5a0napc1VMWqP9t57MqD6fr/1ntz/4rRHWOrFDFMFZ/4ZPiyPdf0/37qrsVDP2xTzhTVfKPfvK0J+tC9tGn2169UNz7BzT8e9/MFtz7U886sHfV+Y3+DE/jEN2tS9E/k5RV9WhQ3M0Ubd1t0xqN/Qt3HZn9Wx8e61Hh/xsE8/VObtWvi2xWMSslXRm66o3+S034d9EyILan+6eIE/bPtPTOrQxkT4qjXc/VN/dOeuPiz6raj4fTP8vRPf+bqzlE2o+Izr91UM16c+WqQsei19Ziac++wllYictSH+WrUjMVvBZqHpkv+Dqhp8zf3Km8Yeuy+rSY+M6qxRXD1fDFdDZ04vrEtcPd5JUPNnTyxmRlIfjlXjX5jcgv+uZNez1bTp05uTj530uvZCsDUyc2g1+3lXIXhjQnRuItccFnBuO9jf9A5Ez8sUUDe/6EO5CqtSFVYHukShDfXgC8CCs2s+U3RVmXNbQXoie7BUHMN/iqgIM1e2Bxo8WsfKFTP9fBnWYd3SxSu9yaXx1ipEUcVs56fn0RY9Or7CtxTHYvTq94hRe+tERHk6vhZUAGcPb0Ctfr/rih2L40BlnvEGUWy99fmtJqSpnDe9TSoPBPTFNK7n4SUZ0KqwnpPK0B5xt9QaG9vTadRaQrvjY3J1P+MQnxNVSq1+l1R7p5Vmkh1P1KkZ40IplHMS34Fe0avoiQqs65QAZ/QFkPuaQ8U9IdbMmjoZQX+LzX40ypFsV84uyR7ar6n+M8e5Med8I3FSsGkN6jz3G2l4c5o4jT8W5nonhJMG+/zASVj+icu1IzLUkIerMOZ+n8pJ93j/RkTsqZYaZn8DGG6XFVq/qsUXSIPKjvvdnSh5ZlMJejuSlyJ/EQ5mt3LBZWnMpSmeysSJfITZWpWd548ka5k3VGOJd73lK/ZXUjS54FSdkNpipR5XVl7pwNDOt9W4sZF8CNsb1Cpm/4yPVpfVfouCyaHc5lfCZzUkBuxvymHC752QSMpS2m8vRQxQvYqkzOf4UXdM8pl74SisBihfI5/hBSlXlRG347lRJVjymnPYBckuucorbeEEMKxMqDETqnNh7LfKbfzOtChcarSe04xNDz9UAl+pAwX3PuV4xmtqRDzj7Lc3ZsJjz1Qoq/0A8IU5frpSjh4Udme0YgFIZ8p33OfJ0H5/5Txnq4cqHFVST+WAglZSvvVRRCQXKTE3xkCgDkBpf7F8uzzmavsz0zgXuB25X/RIOZFnVUCBhfwrmGaQvCgk3Qv5SoGf4yg3CdeBeFJL+G6KgsvxdFtqNIwtQrZpioPb9em2gIlYkYTnrmWKxNzE2j2k1LR14ljRX5XLhZ2ZlixzUrGhz345bdD2fgoiV2B+5SOJQO5FRyvfPQ/yayw40rI4JO8CjmpjAw8warAI0pJ/wBO+R9QTpYkMqr4LiVlcXc+Fd2irCzqyCbfdUpLX2syrVZe5iVQaaUSM7shkeYqM+/XoNEopWZaHIl6KDcveinUUcl5ojSB2nrRoX+E0OdlpefX7GmSiw99mztV7ipA1zInIkUROpw3AceUof5E1vhsU4oWtiDNMuVoelXKDFGSXq5AmLbK0j9L0aVNAUz0fbZUva84XceVyGQF6kim+B1Vovo7EWWdMjW3Pk3GKVVveEnyhnL1FwdForPBohsYEnhF0ZpEkN+Vrfk16fGt0vV8GDnaePCiH3Cj7G0F7AxmFDmqhPW3JsYcZez9KFp0UMr+5SRFgzzM6G5OhF9X0A5ihGuXktbXmBDjlLWpZenwstL2MzZE3cWNTueCK155W9yICiOVuBfDidDSixw9yIOINIXu0zTYrtQtqE6Cr5S7xzlQOx88uoEBRS8oeQMJBBiv7L0SAr9mXvjoAfQFpCp+O4NvrvL3ThnoPaMEfgt5oTcRpIOAt1gZnFEWdk8phV9Hnd81DGlH0E1VDl8PhVw9L4h0O+J8zyqJg80BN0RZfMYFt5pK4yVwO4Sjh3XB1lN5/CfWoh4AScdDbasSOT8GaO2VyR/gLOQ2lLQ/zBYrle9GgOxx5fJukJ0Hk78BxLopmX9GWOhdNOlAgM1QNt9wwyu6EE66EF57lc6+SHC9pnx+DVyJgNIEaH2phP4DWWH3EaUDgDVVGX3RCasKBZDSKbBaq5TOLAOqZsrpDaA6BqqieEi1U1IfRpRPEqq0MaB6KKu/xFNAOqy0PZwGKa1T0BSehSvtD6bJyusLDihFFQBLR0BpkRL7phtIVT3I0slAWqLMvuOCUXkPtHQ8jBYqtW+4QFTejS0dA6L5yu0bLgiVd4NLR0BojpL7kgNAjyi7nwHQNHidxk9oDrw0GT7Dld6/ocfvLr60JXi+VH5/hh3fGwAL1oHOZ0rww9C5hLCSOOC8pgzfDpztEMsNg82jSvGpsJmPsSuoCc/DmCaCZoBy/GvM+KaBLFgTMu2V5Psgsx9lvjKAqaksnw6YeTC7jJfgPJhpZ7j0Vpq/DZcrOCvxguUJ5fkisKwCWipWwt1A0ySoDFCifwqVZKQFIoHylDJ9EVBWQO0aTkLyoKadYNJDqX4QJqewVhQOkobK9fEg+R5s/4DkDti0PkReV7KvgchqtKUhJDAXbdoaIB8p23cBZBPc7uGjZCHctAc8eindX4XHQbzlucFRUfk+ABxfAO4gOPYALtcJjXAv4LQ7NLoo4fdBYyPi7iAjqBBx2hoY7yvjNwIjDnLXgZENOW0Ii1eU8gthMQ9zf8LiFuaCFUHRVDk/EhSjQPchKE6BzueBRBklfR9I9ELdfkhsRt0tRBTLQ53WB8SzyvppgJgEu88AcQp2BS44lFDad4TDB7hbDYdluPsLDhm4C4aDoY7yfhAYegNvFxjWAO84GG4DL1AaCtFK/CQodELeBigsQ97vULiJvJIQIFRU5ncGwgfQWwaEWdD7CggnoZeDAz8P9LQeDJ5Q6g+HQV/s7YPBT9g7CoNM7AXcIKig3G8Pgrbgmw2CSeB7GwQ7wXcFBDng0zAIVFXyd4TA2+ibDoHR6HsNAuvRdwIC6egLuAFQVtnfAgAvwm80APrDbxcAVsDvBwCchN89+7ny4ade80Ur/Tua7y38dTXfEPzNNN9q/G0331n8pZtP+e81Xg0D0NZ4LxqAYcbrZQBWGm+6AThsvHUG4C/jXTAAD4xXaAA01HSV1AI2N12sCRhqus4mYL7pRpuAvaZbagI+Md1OE3DMdAkmIN10bhOgLsOVURtY13BNjUB3w71lBEYa7gsjsMxwE43AAcMtMwIfGm6zEfjdcCeMwCXD3TACOYbzGgH1mC1SrWBls9U0Awlme8IM9DFbWzMw3Gw9zMBssw0yA2vMNtkM7DXbQjNwxGw/mYEvzLbDDPxhthNm4KzZUszAHbP9YQYKzaZ20GG0MEMQabQoQ1DFaNUMQT2j1TUEzY3W3BC0M9pThqCH0V42BP2M1tYQPGm0jw3BSKN1NwSTjdbDECww2meGYJPR3jMELxrtLUPwntFeMgTfGy3WEBw1WitDcN1ojQxBjtFqGQJ12KyqJfDarLwlqGKzKEsQZ7PSliDaZpGWwGuzMEtQ1mbBliDCZgGWIMRmxS2B22a+lkCMbgj8ViuwA4VWu2cHMqx20w6kWS3BDlyw2mk7cMxq8Xbgd6vttAPfWm2DHfjYanF24E2rLbMDL1ttlh3YbrWxdmC51fragelW62IHhlmtnR3oZ7Xn7EAHqzWzA42tFm0HKluttB2IsJrLDATF7A+swF27JViBE3bbbwW+sdvPVuCQ3eZYgS12G2EF5tqtpxUYZrd3rEAvuz1uBZrZLdoKxNjN3wiUiOHv2YDrljtlA36x3DobcMRys23AessNtAGTLPehDUi23JM2oKnlqtmA8pYTE1Agpr9qAY7bbqcFeM92CyzARtv1twBjbdfWAnSxXSMLUNl2oQbgoRj/Fv/OWu8Q/z6x3jL+bbbeAP6Ntt7r/GtjvWj+hVvPp5B+N8X8p+n3jf1W0W+7/YbSb6z93qFfO/vVpl+4/VwF7EsTAB5l3ycIWMC+FQjoyb7+CGjFvioI8EdfjkDwIvm+xcBK8m3CQF/yPYWBZ8hXBwMh4MsVEF7g3lcoWMK9lSjozr0+KGjEvTIocBVQ76LAcB/1DuFgMvUm46At9RJwUBZ6+Q4cyBXmfSVAXMC8hUj4kHltkFAWeUUuJEgS8b4RKC4m3iIsfEK8dlioArwiFxYklXdfCxjn824uGtrxrikaQr20eyBwPEq7w3gYS7theHiKdpF4KJbHulMCyI2s24qIL1nXCxHRqPN5ECFXSPeRQHI66cZi4lnSVcREsSzO/Seg/Ilzq1DRkXOPoaIE5tIFlkcp9wouBlGuLy5qQC7Pgws5y7gjAszhjBuIjLqIK/QgQ5II97ZAcyzhhmKjEeAKQ7EhSXx7V8A5lm9D0FEXb/ludMgZur0m8BxAtx74KAe3+wLQ/WzbiZBebGuFkFKFZLsqEN1AthUYeY9sVTFSPItrvwpI53FtFEpaYe1hOEokkWoHBaYDqdYFJ2W9TLshQN3CtBVI6cC0akgpdp9oXwtUJxFtAFbKe3l2z4EV2cyzpQLWN3BWEo0W102avStwHUazrngp7WHZFQFsHMumIeYJlPnCECNnSbZLIPsZyII1MFPsNsc+FdCO4Vh31JTyUOycwHYlxcbhpiXEMkvhRg4xbK0A9w2EFVdEjlwk2F6B7icAK4nFju91fh0W8H6Br2Bt9PjdodenAt/h9GqBn/Bsdv0kAJ7Erh4Iiswh118C4Wnk6o2hMvncOiYg/o5biSgqk0+tYwLjWdTqi6MKbmYdEyDPYlYykkrlEuuoQHkcsdpiKeQerz4VMPfDVaAOmoqn0eqgwLkLrB7F48knkVU7BdDvoKowElFylFQLBdItQHW7FKYkjlPPCqgrFlLqmMB6GqVa4yr8PqM+FmB/jSh/LWRJCqF2C7RfB1R2OWzJVj6NEXBXLqBTisB7LJyCjfHlf4NNzwvA26IpuxzCZC+ZxgvEo8H0r4B8HJaCjVDml0qlXQLz56F0NwJnspZJQwTopf8g0tcC9T5AKqyENZ9TPJovYG+Mo5MC94kwCjTFW9HLLFongG/iJdE5D+JkCogCTQXyfpc5tF5A38RLoXMe1Ml0CAWaCuz9rzBonQC/oYdAp1zIk7EAKq4r0Pc9yZ95Av7ofPocEPj3hU9WOfzJPvZ0FAKWzyLPN0LBT8GTGc0BWYudYBchYVAidTYIDeu7mfOviwfyDXLy4oWJW4jTX6gYmcmb/ULGWNycCWWDDIeNr5bQ0bWdNUOEkBFppNkrlGzp4cxJNyekP2ayqworN1Cmp9Ay9BpjNgkxGyHmR6Hmx4BJq8ANmY6XwkZCTp9ddBkg9AxPYcs6IWjtbLJ8KRR9AywXIjgiY7CSV0dY+gtU/J2Epn5nmTJViFougyivClUbF/DkZydX5D2cXC8jbB0Pk9zawtdfWdJDCOt3lCTPCmUjkzmyXEhbNZMih4W2DXIY8pWTN/KChyDHQoS5nQCS6hXujsFHem1h7yJ45DcR+rrWosPXWgjs+xs4ijsKhYvuwIY/UUjsHw+N4BNC49AzzBgrRC51iRizhcplUnmxQshc6QYttgidq2WwYo8Q+tHbpHhRKF3nHicOCakbPqDE2w5WSYssRrwtxG58nxBvOZkl9e7w4aCQOyaTDi8KvWuksWGPELxyGhm2CMUrXeXCSiF5mfNUmCg0Dz2EBP9QIbrfJiAUdReq+/4LBzkthe0zYXCzrvC9PwouxAjj3/VwIKWscP75XAp8GSKsb3SbAa84hPdVkgmwVKhf4gz9Cp8R8gf9TL7sWOH/69TLaCj/B1wY5N3pssLARB/r1vkLBRvd5tx4l3Aw6hjh3O8KCkM+ptutFkLDNWQ7U0l4OLSIaesChYjNb/NsrEuYGHWMZLlvCxZD3qXY9fpCxoVBfh0rKWxMymbXLD+hY+xf1HrwjgDStS7IqxMVhZFd0lk1s6hQMvo3St17UUi5jFAHygsrW98hk2e0r9Cy/OdUutFKiDmxiEe/hwkzG14gUV5vwWbo8xS6ECPkHJTNnx/8hJ2xv5Enu6/g07nwEXN+iRGCJlyhTcG3LmFo+KukSagtHB2cxZjZAULSyLfpktBaaNrzJlXc44oLTyN2B3hyvLYwteU5kmR96SNYXUqRzRWErLV/pUdae6HriAxqeOeGCl8jDxHjXDNhbJerpMgdWFQwu44S26oKaWt8T4fkd4S2yVeokDPcT3jrWVTAg7hywty4N0lw/jHhbqezBLj/haDXOT4dfIWzIoS+5XaUIG9vjBC49vewS3pLKJx8CXJZA4sLiKc9wNv3ZYXFYXMeQM09v4LwOHxhJswKl1QWJpddngMxz4pqwuXyqwvwtSpa2Oxdlw8t75oY4bN3Qz6svHExwujITQWQ8v5YRzgdtdWHp7i6wuryy9OhVLC4mvA6bFoqjB5MiRJmu4edgVDG4FABd7/f4JPURejd5FAxcra95hKAR664B5qcedFCcc+wFMCk9gsTlLd/Ayx7OgjPY1ffh0nOghhheqlhKRBJ7hsmYG/9xiN0bH/TR+Aeu/gSMDIm1RTEJ+y8D4nsFc/5CObdye8UgcGz7eNAgX2ZCb8B4dKAKEF+lcXnIXBzSkMBf8ud942Xtew5H6F/4js+u23s4C8m0NNrT6rBbi19O1AsYdOl/wYtdX5CGx+xh1ETPiu00c6vK4tZDEl+/pZx7qxoHyLWscXylKBVzk98zFdsZMyot9LN8cevvauKqXQ0n/dtkRnce4e18hWT2XPzUQOc++6VILGcFdvNS/4Tl7bi4yixoNW6xt35E5a1/ss6YkmbfrHi8p+o1LXfthGLGvrs4N/S//Tc2TTylUgxrZVeG/FL8p+U6xtGd4gRIxvcpue8+Jw/EfnHF38ZGybm1ufRdqN/v/rQu7txwnt1fMXyhj7ZZ+HBjIfS7filX8WGixUOqPVyryk/nbj/UHhw+tfpn79WN0hscmjN2A/6zli7Pzn//05B6oG4mf0/eiYmTKx0yXovfDZ41i+Hrxf+TxVeP/Lr7CEdX6xfyiWGOzgquvGTr77X5ethU+atXLfr2OW07H9TdtrlY7vXrZw3Zdg3Xd979cnG0VHB4vjf8b/jf8f/jv8d/zv+d/zv+N/xv+N/x/+O/x3/O/53/O/43/G/43/H/47/Hf87/nf87/jf8b/jf8f/jv8d/zv/BVZQOCAmKAAA0GUBnQEqAAQABD6RSKFMJaQjIiIyaDiwEglnbvx+nB5AeccbV0d/APaUXeCT/hf65/iP/J5Pk9+1/2H9pf7T5CeIvn39Y/Uf9k5DPLvKP8S/Vf/N/b/8t73P8R/xfYN+nP+d/VP3////2Afwj+dfrv/pewP/c/QB+z/7e+7r/p/2j9x/90/Kz4Av7h/tP///5+0O9AL9pv/x7Of/X9i7+wf9z93v/t8jv7Zf///4e4B/+/UA/5X///+3av9cP7t+Hn4Ofdzxn0WWIV29o92GypUAHe1TKfwOjbyQJjPpKd6r9p3vQTxdtR7uOVrokxt0SY26JMbdEmNuiTG3RJjbokxt0SY26JMbdEmNuiTG3RJjbokxt0SY26JMbdEmNuiTG3RJjbokxt0SY26JMbdEmNuiTG3RJjbokxt0SY26JMbdEmNuiTG3RJjbokxt0SY26JMbdEmNuiTG3RJjbokxt0SY26JMbdEmNuiTG3RJjbokxt0SY26JMbdEmNuiTG3RJjbokxt0SY26JMbdEmNuiTG3RJjbokxt0SY26JMbdEmNuiTG3RJjbokxt0SY26JMbdEmNuiTG3RJiguu0dS2PdOKc52qYTLtqPdxytdEmNuiTG3RJjbokxt0SY1i8oGUZeey6C01FcrtWT2OWwMkyPAjgTNh8j/CklHhSSjwpJR4Uko8KSUd8/7tTLTAepmbjla6JMccSRs9cXnzPedq3bUe7jla6JMbdEmNuiTG3RJYVWkIy88CNFxijla6JMbdGdaQQzlab3YZ4xuiTG3RJjbokxt0SY26JMTDS1YkY1W2vWuiTG3RJjbrWAMoeje769hAZs4+R/hSSjwpJR4Uko75/3aG4bEP8KSUeFJKPCklHjqWu6Ya4qKOUP8KSUeFJKPCklHhSShiJynhOBOPkf4Uko8KSUeFJiLpbzif7btqPdxytdEmNuiTG2a63eNuR/hSSjwpJR4Uko8KSRF0t5xOqSJMbdEmNuiTG3RJiffdrpkf4Uko8KSUeFJKPCklHfNpB1d54yZdtR7uOVrokxtzJE5QgvdxytdEmNuiTG3RJjbokxPMIJOJ/tu2o93HK10SY26FyFdz5H+FJKPCklHhSSjwpJR46+zSZOAzZx8j/CklHhSNCIYDSJJMj/CklHhSSjwpJR4Uko8KSYYj2Ra0gAM2cfI/wpJR4R1VuZgRx8j/CklCpLd6TSZ+UQgwk2kacjRHn5D5xySP8KSUeFJInen53Fso3RJjbokxt0R1zE18Nt3HK10R3wHnZslp3/8t8wKqYfqMjjADBzFXUDmzj5H+FJKFephHT0ko8KSUeFI2ZOVG3pjbokxM5zB8/5ZkJ4yFJMNx+K/+G8Ix9aRx8j/CklDOhtrcXCvUeFJKPCklHHMLonT9tR7uMEtBwlDbAuabdEmNuYcUUy1AmOiFe9dEmNuiSuwDzdcz2vWuiTG3QwOYo8KSUKjx4zbwrmNFCWgP6Y6Srrf5geSSdSgW/T6uKUBcaMKc5lVVewIdwpJR4Ukid8zCZdtR7uOVmRQElH7aj3ccSI2F2+1MQECrdspaF3cvJcabSOn1YEXBsfHaBGj9VU44TsAo5WuiTGs0iTj5H+FJKFdtAbmNuiTGsj5zX0P4tEiA3DGBAJXu5DMsiSAv2w9y408T2zop3HK10SYm5MPONM9r1rokxtmT1kf4Ukh300hmDXg0hbhbycfI/x1KVKBVPUdr3N8RbtqPdxys1t7zYfI/wpJQxE5UatR7uOUsaBUx4dVbzaWhH+FJIb4XZmLI7VC8pKupWuiTG3RMDmEy7aj3ccU16Bkxt0SYoCwRQ/NjeOmP21Hu44mi8conRUHIC97E/wpJR4UjU+AcvxJR4Uko75jgXPkf4R2S5rOvmH6CP8KSUd8cNKH29Osk/Ykxt0SY2zLKSP8KSUd8xwLnyP8I7Jqhp14RvEs6XRJjbmJne3DjrK7MdDla6JMbcxxBRytdEmNZ3jdEmNuZJyLPl7D51d/D2RVydtR7uMIGglWzD1kccOCN0SY26JLATo26JMbdDBH5MbdEmJqRWf7qz959SirfK10SV3iYHKSaAZkOpn9c53HK10SYmgXbhGf4Uko8KKKGyFKJH+FJId8JP4cF3U6skEyRyKjlZsh7olQ+CJgyZciFwJjbokxt0MEfkxt0SY2zc46IwRJjbojqg+m/tauxhUOgh/wkZaoY90xAHwL7dsDE+7Eupxx+h93HK10SYoWbD5H+FJKFa8uRD5H+FI0D2fNuKrv4adb2lQopUwr6AyvSm4cVV/22nyx5T55121lDW7sPz5H+FJKOQj8mNuiTG2cvUTo26JMbZuEy6NKB1eF527f8ghYp4vFVKXUlbDGYzC4fIiKC3RAnq14bR7uOVrojpj/jVxD5H+FJKF4go5WuiTNymBjN1ljTAiBEmNxIxlzQ2HwoBYgddEmNuiSwlMiG3RJjbokrv53FtNGlHu45Ws5eZgAyiFoMveXz5HsOcmLsZ63Rv8gZ3FL+aliDDHu45WuYUIGJmw+R/hSSjkKUElHhSSjwvqa8EfDXGYEnie6umaZ3ZVNaWQ/kQE//kqLNVg9cdMD/UoK/MBNqsR5l10nc+R/hRVrjMbdEmNuhjvUTo26JMbdEmdzo9mS8jz2jFzg0efsJczFN2GONWEAJ3EUARIqUQ9tR7t1tmqKNXEPkf4Uko74rDA+QykOVrokxt0SY26JMT+kf3zNdmVVCXgj0Z/AaVFIcrXQuzDmInF+2o93HK1lumtdY/Jjbokxt0SY26JMa0+sQ9MH+pQV+tMdH+u58j+OYXQttqPdxytdEmJrKu6RrJfPkf4Uko8KSUeFI2fWIemD/UoK0bX8UBjLZRx8iLfi+CG3RJjbokxtzD108v0j7uOVrokxt0SY26I8i8512FBGauZ4FwW3cVr1rN9t4fuAZ4Uko8KSUeFFBDROv+9Ikxt0SY26JMbdEmNuiTG3RHQX3XqJ+7jla6JMbdEeRd8avlHhSSjwpJR4Uko8KSUeFI0qXRCcfI/wpJR4Uko75B6cMDvMpI/wpJR4Uko8KSUeFJKPCPEIBp01+klHhSSjwpJR4UU+BW9dXZSR/hSSjwpJR4Uko8KSUcl29GsBQs4+R/hSSjwpJR4UU+BW9dXZSR/hSSjwpJR4Uko8KSRNuy826JMbdEmNuiTG3RHYPZoHl+nSN0SY26JMbdEmNuiSwgHohnWD/hSSjwpJR4Uko8KSULLMdmo08zl8+R/hSSjwpJR4UjRZXUko8KSUeFJKPCklHhSSKHmWJYET7Fr2vWuiTG3RJjboYuwa+eOJx8j/CklHhSSjwpJR4UkoZ0MdmJ9YCZWekte1610SY26JMaxUv2FA2eFPz5H+FJKPCklHhSSjwpJR4R7JbTuv/dzu/82RZ93HK10SWIg8eiRl5v1+n8KSUeFJKPCklHhSSjwpJR4UWa/+Y3zz4c6MEYpSXJJR4R5P3ap1K8B9Eyw3kxt0SY26JMbdEmNuiTG3RJjbojyL/5zJbz1qrnuK+MdyzP9S19TLEVhM6Hl21Hu45WuiTG3RJjbokxt0SY26JMbdEmNuiny7aj3ccrXRJjbokxt0SY26JMbdEmNuiTG3RJjbokxt0SY26JMbdEmNuiTG3RJjbokxt0SY26JMbdEmNuiTG3RJjbokxt0SY26JMbdEmNuiTG3RJjbokxt0SY26JMbdEmNuiTG3RJjbokxt0SY26JMbdEmNuiTG3RJjbokxt0SY26JMbdEmNuiTG3RJjbokxt0SY26JMbdEmNuiTG3RJjbokxt0SY26JMbdEmNuiTG3RJjbokxt0SVwAAP7w+cAAAAAAAAAAAAAAAAAAAAAAAIjm+y//90nLzazTMrk86bzeaWfkqWNiP7Ebj8LcyngbkfhtXgZdwdNYQpg6LOTypuR2lzIHiqIpCs3dHxpO4Boy1YQW9FoJQiB0xygQ5WtjUfECi78AqbzeXGECYLGFGgYGYlXZIyzAAE5/UJm+hbDQF5OngB3G0ig4yLg397cuPXhB4A62FBZiGcJmKlE/LkGkssrWw9ahW5JGP8m1fUnpb+zfvSix8tMf0MX7gl3NyLS0jTxmrsBqAxUhawy/njRJkdtClSIqtvyz6k9S3nWIi3XAAD8l6ibiZ0oWntVIHpVEh0bGvCd8OVx0yrlCqStZsD99IaXNCtps5sh4cHUUwahcWEzTxqY6pUuncyx5QEQv9pYoBcoLVVCwQpxklLqxiBIcAAPbHh0rfQ1RiJzjig4x6rVvDb0TMVKJ+ZCp/jaFrK+QWlT+IGRD3bYV5S1faapcRUmHoAYzetr7mQRTMdveDAyIf9eixYAGOgjqxWHpb05/sBk819xT1ME7RBzB00FNPF9/5Iw5qzP2/zNvPyBbM6tr02Qi6HAfxvjNa9+ZXgbAHLzdfcVDyNhoC9c/dOe7uX58YZvoWw0BeyOKNkla2Sh8/bp/JNZj4vBXhpojvi/GGbaiXGni43ead2wAAFV6wDVgOq8Py/xcHIbU4u1TYxNQ3EFIQwmOGIJVkmCg044MRek1gjzbvQLFJ81VPQDLrXpeBKXipdTdB5zJ8X42gl1ksy3D1b0kNg/xRNKPK1A6wbqbPII7Y1s01yuYg4dFcABjGDB75Ht8bvaPOZf6pRrn9RngD+UW7wm5D+5JzataGYwvZP3I23gX3IRPsh617cJKeK2/vfmV4GwEA5fF7lCLFhjGgLjmGzH41w/Zohx7rlZK1/yuorgCyJi1vrj1jE8sVuHnWiPn/F3g/l0bteKQA1MgAuPyQccBIEHacF5u+N3tHnMwP8xOykTp6aslu7rdj5g2Kxcru//NVHFJ50EPZdJJbvh9kGAgFsN0c2ZGLAVzjGB2NF0dlo0b9YY2r6YqugSLxquo3FHfZmmneHTFIoojKYYAXvSEzM8SIZqdOZle7UphMZmRYPg9fBIofGMBX6tfM8Qpy9XQ5LTGEOlNEm8om//keYUVvujMljBv9GJIGRR/urpn/GewJ351+MyVLQAAjOy5mEfLZHnM1ALuq+vgkUPjGAr9WvmeIgFsN0c2ZGLAVzjGB2NF0dlo+16Tx5N8drcsdl8LYQakutrwPUHddY3wA9+OaSGWbHPe0gJunwqJBWrhHkE/6tfM8Rfh+I9yhEQZllAXHIoH3ZtGE/3vDnNc85lVSKatohPt68wap6+k7w6YSAAFqKjB8+XnsjzbvQPdCj3LPp9JsttISn5eu2XLDLlLvJpgTgXXIr2kAEFAYMcYuacrJWvzjv9qi+Cq0JgcEaMsVuHkQVNkYTGrgYuYSvl0oAADWAxQrz/WqhegJ04sTsEJ0fy8GYi/ndMA/F47/UbuOmp5xPSl4qXTGWeawx/Qp9zdXDzLcPMKNFJ1adKfCp8OAAZmrnHSIqrQo9P8WhioyGkXNUWkMx5Pvj3U0LcFDA9Md4NJCYAx5iRgfT+FriP0/kICXn8Sh+bwb7OAXMGuOQEz6Q2kSFldSQEJ4mP8fe7P+v0G/lnBZ3RSlT97RO2wKRsMYOi/WRLem11OZ62+ZqoEDdtmyTDIf0dCXkaBjfNgFu1zHIUoR78chCZmcG8rd/JmCBKz76kPWGaU/IaexyO4k8MPx+QH5uENvYTFVOGN5AWW8LSvo+P0c5812hoEAY5t0z56iQ051ULdomuoerx8HbAsRhBkDG0uLXQHGmgJ04sd47BZ3qoCLkO0IUIE2tKSDk4Bvw7Ngy1vO+evFitbUgNMTMyDiWI9/Q/D9y8b44eEAiiSAG0KzI8cwFFSLCChB6Dl5B5M47q4pG8qKtIjBv6MFdmQrxDAeqkuk6xgCIdb8JnRz7y8OdKNQuG1HLYk7w7M/l5NFoerC+ZTpbOkmzDPP5NqO8s95PGjeJajEDMr0YsNpsMQAR64YqUEwb0CNIOT0QjTQ+4p5WEYix0zEXLfWahqCdD04Zhkps6EI8T+ZjJ0XDI+0GqBQzhv3XASYAkwP0DHJn9nzLuDMEl+TiCECUIMvTOV6+zYBl2/+OEw9DN4rQzb8I9THTK60H8iAhFsN0c3nEtX5vUGVD+qIn06JDENHhAy8hJ2qtZNZIaR3kum6TodAn+Wdc0HBxvz7E4+5OtO2jsdu2n1ax17U0cFdW9Z/NYHCyrxzIzUYVXRZ4jvPy1zmHRPxXwTZaKZTW+uBsKq2w4uDri2jJTMfAAGKzs2rrozZQnFExQHYxiKocbvw/Dmp2qIFvmG27tru1di+Lnp0HBCqc/+jx4dkIYoHgD4lTAzEdO2XQSNPpFXSgq++VN7TPQHhs7UWkMxIWerYmb9+YeGTfZSDvmhnClKYSadj9AZxFn5k+RcBRaeH/6ohb+qKu85SUKk5mMC2NQB5n4B74EbGWTDYt6O7d002pmD2xoyYTkXTmMP82OLZgCEJ+TgXwtR2qDAhEOxFLP5mO96Ge1pcmMzERBCOZxh3H0pDyhOGofsda3clIBsRlkWZJc/wzAZ3YqTjSR0OS0uM3a+hOBkiqlYkDzInABERZoKyzZXGAIstrfUK+xQCTBdWsT6mh4h383LxH5Hgr/HnpaKv1cP7ndRO353RNigsxy/2sKW+PPWjsZ2V8gR1g9y5mKDbbzffHmdZNbkVgSJ7fx//USgHcFEpET+9rY+WW/PjPtY4mQntkIXARLzw0uBsLuUpY+YDQKqEt1STv0fXenp8zX+ZHTamzBxmL/V1zpvP2+8bAjGbUneH9GT2YtbMItudQ+q/+BRPv0hjbqL0FOOEN7N9HfLV0mjDVMZttPZo4f7j+Fjt270wDo5egcnzZzTcGV1jzovnEYWtpPC4ZJYQbvt+1AStsgDH0qjqMxd3ciP8SHUGgfrGQstoutcVx0js6CRnW88JryLzUXdMigF0c0U6OgtpHiTS2Blm0wGNiuZda6dCt1W0bS5ht21Uvrlc57+u+XpwztDAh9/fohnx1Wbfc9mtcbA9lSlENJQ9QgZiBslYqBhKwYZgnjqRZhEM5vqoT2C1BGmJ0Clw5ntknFTJr+bcoei8RmizPF6ERG+hIvIacPTxazrEZx0AgFJwMDqr0lNf8ZEzzX6I8/6RoPWzG0X7aoQz1TY2Ng+jg3fp7x+Ti6a5xEA5y27GStwJMmKf07OjueAXoTCoKuk8CZ3B98VukNx9d+8hPK36WtL2hbEQM8R60H9SF205Em4yTOa3A/1aVlyDMhvzcsR02hTCx6fuXwaZy50ym95qzdcbVBKrUYNye4LiefxSFO//9nyKTuOkKWPwX261r+wNbut0CHqWyPoVjhh2yXHBpZT0EQXCfkcfzS3htqGZIbzMQpjkyzR3I6F3qfU1/4lsF0ofQowSa8hHi4e78iGI0Ll8DoPE5oB3aB99hNGX+pM4uwDXgFHjxlTTipItxG0xadVIOWYH3FDxxW+RruAwJHHCMBggcsr+7w4DnkNBXBCZZFXzdrgWs5ag5APscnlxmB//zcS/dqzf2QCvqgfLJMkTIeKnFjmwCunj0Rg0X8KzEZSseCXeAQ0Sytk2dUNX+q0aM3tSoZxOTf34JkEFDPeYFjkTFLEgutRK/YM5jkigR4iAyrSMjCxp1Yz0hWl2qxkktpDxw1wJaCTMPjo2LFSxWtikJ3jO7xXN/B0Z3tIfx6YKC4ioUkyMDp3RN1l6a02nca0AxdJfwmUfO4eAHjqRUpRQUznsr2HjAdzCkI/vkug4RwTZXsI49JK+HQWCCNYS7AZeFyu6Q9vJlyfUflB6Y8R+Y+W7dkVkOJ2cHqZl+z8uhgQCnXa+eVWOUwaqUh7o3EDm1pQhMjwZJ2gMVOn1VcojT7wmXhevyeLapHiAVlhwvm0I+rywACgAHyNR+/ZXDXby96bArWzt5RIiOMaEYMXEFZN2X+s95v2y+ZluHkEFTInhBPGag/5pssPBQzVXCYcBrl/IuYgxM0MsOojnCQ2878hRlCW0ETig/Bd95uew1yB/0cDrJpA6xCyRAhFGQRsCUchSrHKJuQs44zdn8iZlEIyEy+jaHjg5qRbpexJqlFjHqCC6B/BgmjZvnEgLuCcrhohkFMJcUa8WM2vn+/Jb1lJ+KrujPA6iO4D1tQSlpyuuPERnSdfQkn+vqnZqvRU7+AL/kuDoMyUZxCWnAF16y2XHfGzqPTuMdPxmYSaRpaL2hQjl8mLYY7fPbEw/SZIk9Gh9Eq3HBtN9FCOLT/nCkHJgXRW6LD5YGxzeJhWPwjq6/62SWt6qvWed9R5DJ4dwYKZK1RQsXmdRW9Vo4K6mwaBD2Oc3AwYcS635oTF60oXUHBgF8HlvzSpRprjGGdc/+wA9taNEAvhufcj26L2O6fI/KZoEjD0DtCFCBOKldKDre62/gUTMGRmhEUQv2V+1FMGyRubHwXwQLIK2XmGlqy8lYCKFlkyANOyr/budkRvO9APa8DuQQtTY/wVVj0JkV27hQO/aziEqSIZNUyzty9/j3cojTovYx7RSsyQ7f1OtQmZdBdvmTxRAoktDoXXzQ0CKZihHPyuZ+z6BZOVRj6+ieUP0CKFjhyPX1gMAmQ/rRLfoDeER/9gCITL48SBHKLHY8UJ5Xl146qdHVjXF5eRFxIfN2TAH60IfRCX9qAoADshGlE5/874Ny5hYi8CrK7XWxVqwL++AxbB/ndHpDIiG1iuoY+imT/GfskvbJTRshIUi1IPr3ZlJAZ2ceWEQzNqciuXCHjRV2ytKiscAQKrobckohl6MBdshzJEBXVgNm1AAsJSKgmrZMCFhT+tYABB5g/cz7oY/4fErWLqg4ssHu01ORLGw1g17R61Kr9jhbj1V0iRArM7Iah/7O4Bd4h4IcwYHU2cGA0DRrDZfzkT0sI0OJ9xkUFpSY7JZdiJT9WegCxbplW0qc5ametFQX05e4PI6dLNqsGX3MER/LJ9hKZKyd7zZDNn9/Y9lan5izxC8Kk0PYV96ZheaXkgf8sn1KqvRRcYUbSNTks/Aa0I8ZxPtjBoEIQqNnFhplR6XoAyyp+h3JJMZhU73zdcYUCIL1GZo+Kfa8dVc3eyMKrPmtAax3+Azsco8IpWFfDe8VoEcObymv7y9ikf6d4FlfdVRJIzfBHsjhpDj8CnF5Y/eqcxz53XeBvrO8KUJO5FJmksMGiOuLbfKDvGa0ZDItoxMd7vQGZiI/mFUotA/1leNDNX7BwrROBO4pFNxW4hk1/8AUcoJS0661gXBFIB9qhKVP9xeP/LFnrO0DRugnbKL1h4QvMZnGjza5D741JV51HMbTtH9QY49Ld45QC1/hdxoK2faFQFJa/uB/9Znzp9YSUo8RwcBlnPJSqwJZIUICZGtYPu86Vy/ORQOVRFO5vHH/vKg8OPUKHCIA/isqgHTtDE2DI51+oLGZIfvIKoCtDASg4CpIdiJ18W4r5EkGtnQKhPL86DV+2+GVBVZcYDXAZVjXa6tENTTqBhTyPczUv2aZ3MTURIqHYpckOIj5B/rS+CyPhrbFefe4KmXw8Lwq9MYAgsw1MqRudb/6HtMdRE7QAHa8RBE/mwGPRO6N0Ye2ScVMmv0kyAYwM81aUpaDefT1uqu5yT/spnFnHZruLIGtutpbrAzYCP5jCW+DqpQbfGP7AOlnQv9cceVBRwXycrKO7AB+nmZ02f2eFy/ARPoqBqfGeZNAKcPvZIRwjKWMZHAv5ZlORsSYTjBdlF0grMjIQWYjO90m1qQVuvk4e+ayog0bmNmLuCcnee3DIdVKD8EK7jZtUi8J7mtcRFRfNYiVt6uReQmKCDH8QsSx2z2uIbI9oYgvotDA09nYOXbYXv9ulg0Hqpf20hOFLq8U9AARodOYe4XkuK2/qjLvqa40TNXUDRRRu/i/hoDIuBRdI3MtdqUxEHO42CjSOIPjPUHTYpe2/sOv45bp2QOhCIgvOetwLpEH1QDZ4L5jtOPL7owvvgUnaaKcfjz1Z6hRkCAEE3EGy/OzK5WZqhk7/bxtQ2DapABAtERDO5m24oIgQSToLG051JPdIAmK7qwe6t5SlWMV8KWn46qm6vOCNewtgSKY4M5cN+Rgu+JdB41ehNgOlCSBnw/Hdn1CiLkcMV3e//Zc55x+sP9a4UjVinUbM47amRgGDn2Yp16unSP9VwGCBpgbZdNpwBxNY5K3zTuRXqSDxIljPo+cGieI+hWafvBu0Xh00GZx6068SXAbgDfu35knSydXh3xXKZX8GWeJPh2uZS1YLLeAlVV86dKcOvQbsyZA/0/Ul6BCluwxhVCF7urln+oVRLoaBLfh+Ji8RHr8xhzAK+IePFGSxPVCuIK8RKxrDKlIsDztgqxrfB2pNgXzUfA1ED0Urprub/d1pwyRfiLLNhlL+dtAeVOi9BBrE8N2i8OmgwDUCH8Kg7W2AuDE+2HXG40phIWqm0XzGPV0mh5cHaFkXMGJNB77Tfw+2HUBdfwfmtG12p8gn/iJ5ojxJOKTIIgJ016HHJSyh7Aa/Lht9jiAuaM/nKXkHoAaxoj/p9FtjkQCqEAS9tVxJ+BjSynm/KZuNIjWHZo2ZbIhLTuQV3Mwa7fdVJYNk/0GlBUWD5+sKgz7XbjJyJAL3VdZ7+Uz65m+eo/xy6eWr0hQKMS8lACYa8Tu4V87tM5X2b2dcMyFsd9yrFprfPYvrckBkALZBSaPbU1Rcbq7FX9rbAXBi5uuIhkZBXLAqhg0phxj1dJoeXB2hZHs92uuUYPYMn4QCbIuG3Df+aHNg9Xm1pwugGE4kCf3hxoK1K1M3pZrLECEDrBlvwEuyRuyiZ8hMuNXZ8CnTPQ3iLbDTxjvWM52ORiZtAj8N0u6YnAmcv4vu6qcum3suAyHKwcV3CBD54sfIuOFhVRQcuJbryrHneh4bGp/m8dOiy0dphgL5mtraA8zLBtPpaKoqUyo2u8ibXG2sxmaWdr+Pm0h5Ugy0eWYuUCcD6b/r/y1j6okG1XRyNjDZK6LXvdt5P8KzX+IEYbyjZLkpGP+MqCE7MtqYmk62y4J7b1VZHAL/LoW9JjOVaAFWatfB3zz7HDIFIaICXaebnmyeDYAfj9oLjGj4omrb1Ys5OlUgSTkfrz1CdyiYPQpr02wFleInrj1XKW6n4bnqcTPtYQCkIIj9qUlVgpg72IBGZWbHXxf7fJls4kR0NKXRW7fhxSe2o8m8lAxeFAd/M9yzARENwY9U4LcEy0XcPvcHaFlbhXaSFFRScMdaMGMnHnmROXWBObw56uKpMUkERLQGD/feHXCzLMigO7oEUottFAIBX0z/WE3WQwAALSCNERgnxeAVaye0DmpFJE0/0rb+oaeNll8sDbBJKUJdklTK/7C1U2i+Lydd8lAxeE7Tme5Zfz1r6UIj2VE2QY9XSaHlwdoWXwgE2RcNtoD0jHNbmtGsnDZmea9SZwvPLosqSB4HmirTAVlwoB+34Gtid3kVPTTyWOYAHkD5ecmOE1OxWyiaABaQRoiME+LwCrWT2gc1IpImn+lbf1DRJWPCnL6tPpjqoh/H+PquvxYhg4dk3AGF3NL9uBUwLMWT7rhPtEvFiMrcDEzmMzK8qMfkiwkiwKMHaVLCYzu8yIgsvGXpDnnU1VUc+9ajhPQhtMuqsq889iTXNeMdS7iYyD695VSAD5huepxM+1hAKQgiP2pSVV5qhfvgN4LBY8Kcvq0+mOCrZSpXqGmjNcxt4W0KAMa3T0cUH0kKhfT3tmfyWNgT8/mM7YVG69ZOULj2nWe4HUFRopgLPi1WcVQ4QmAAipaHgYKhSgEkYm7J8KS/jiR86ZOk40+QAB2w3PU4mfawgFIQRH7UpKrBTipOZ+3SQ7HhTl9Wn0yCXA3MQxAxB4e9lrZbAzArxb8r55qTYQLEkqSyavR6as6ETAmnRdJkrmNJeNeZz/avVV7qLrWDCe7X03+ArBY/sh6Zg7u2+zzqatq9EYXUByq+2IlDR5SMRIUWqyQJ/eG8M3VGd5wChyBVQBHcFoC3eYeSjU7isdbQexRiS59Q1VZzYKsQ+HlfyxrbevuAPeuUv54Gtl/eTbyejyfpMTgATMvDUkT87ROMaHHk+HuvSDMSVHYauO48Su+oIs2mWqvqaTF0IiTDJNUQ2j49PB8Demr2YeTJn9WBDylLFv4kqsn0Szlh9tdCROFagOn5loM4yPtRAJGgAN+gX1rkzCs6VRsHL2EhLnBL9o8pIZia3NX1E+CFmK/cKTUAD3o1goaxelre9vR/3Hv9Io0OhXmANoyaGMWLx7rljw2sM1gFdbLf8EWbTLVMYzXoV2FpieyiK4XtHdDngTCnJohBNNRN/mbYEAKDvQRX0WRQvIcfShMOi3B4w+5cddCQ5jw0Ifwb+M4LfgrMzV38XFKp+IBsxU9sk4l96py7zVSBMis5x1iRL5NpmVy+M58QTAAQ1g04z4HrRH2FMNcjAqyu1iqWOrc61JbjErabm8JXt93UTHKh4MbyzLZfQMB0T3tlExyobgiV8YXTIWZry562F1AEr09G4ThRZT02LCa1rT6ymHxNXMLEoWAY9ihicrTrk2lpBLZY3zkD8d//+4h//YNv/9vo6j/YLPP93XyVePf0iaJ+U8no80JzsoVolYG+GA4YpZbN0yYTfYUw1c3KwiDaORvMIz8uLJzRYwSpt1gYAOL9tf4UDGG47BxzNXfxdBBnRmITjF7ZJxOX2tW9y7wBEjP/4U5PcxknmPgYZ1KYzLWWeKYBsERwwf/BdRQAwmAOMDpOgKJqtGs04QfjhB62b+JDD+lcGC0O1R6CtFOKm5Rdb1IJDLAsgPZqjGa9Cuwx3xqVEcx6EinrqoYMTCnJojcpWvrjJzmHUmJ0Xts//62//60J//tgg7NLR8eng9eJxe4Lxo6LCdC+HWGAI2EmEwLRBrDjmgTGeY1C5NQF/hpk5OJ1+h0z3Wl5rNM2eiOlgPby+Stzm7Dh8x6GmioGeYC75oznlTr6iiCN6jlGdYhj3LfT0H8J0MFoZEpBr7WuBdMD8AkjVX/faAAAHai7PMqNz/XaKgKTBDT1NchUq86YinAfDX9RXiXeMNyEeWcWTjyKAlQIzUW3Y/SRA7KWwgeIcNSpLHntiZ986kgdLfVGwTqD66+O6otfK+w+2/ft0x1K5cJITM/9Cp9REQeqgsMlEQBA6CnUm+ZawAALEhhKXu8IRL0c/Nd5kg6IJXSTOsONHB8C2c82XPZAO7TBcsJACV9PrLmA7Xd9d2A9luHopHDaQHRMqNpxMOplBAmV+p47HcPBmt+8D4HpKpZyA91KAJ/ApihonVDTqHON24N/C5nkGMkp8ayYT32P2t+J+fhuR3HFRu0r4nKTYktAAAAnGnXO3i9tagoLuCXO7tUm30JTM3HDMSF0cFdJiXJNShblU7jFLjEbrbh3Lym06dN2V1hu7MXV8Aa6TvSXu69vBv92V9e0heTAHL1spzUD1JvAh7LpJGs9Y/6VT7FU7bhf4a1iBkLZR6EZumJovDdVJpOmLKsqhihywgfgoDomVG0+uWaZbc2O3z2imPIVQtg3cp73+MIIH+IBX+SvlizCxcHxvHOEY8dCyvKqx9LQXWV0p9YEZlq2p4AAAfF/cRxG/9jQX8aymC6LZ8RSOErMzVBXId1ULmOik5bagJaERMtl7/wCegLiZ/kJElnfIGHKqbDRzO6DfXSDW/gJSzsAqZAhg3gaQsPpjnsbNRfthL/wCZ9vJaOYVey8X8hYdGhmllg3askKOMIAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA";
    const HOST_ID = "hc-search-host";
    function findTopWindow() {
        const _self = unsafeWindow;
        let t = _self;
        if (!config.out_iframe) return t;
        try {
            while (t !== _self.top) {
                t = t.parent.document ? t.parent : _self.top;
                if (t.location.pathname === "/mycourse/studentstudy") break;
            }
        } catch (e) {
            t = _self;
        }
        return t;
    }
    const panel = {
        win: null,
        host: null,
        body: null,
        onAction: null,
        init(onAction) {
            this.win = findTopWindow();
            this.onAction = onAction;
            const self = this;
            this.win.document.addEventListener("mousedown", function(e) {
                if (config.auto_close && self.host && !self.host.contains(e.target)) self.close();
            });
            // 兜底：document 级 click 委托，绕过 Shadow DOM 事件拦截
            this.win.document.addEventListener("click", function(e) {
                if (!self.host || !self.onAction) return;
                if (e._cxaiHandled) return;  // Shadow DOM 已处理
                var path = e.composedPath ? e.composedPath() : [];
                for (var i = 0; i < path.length; i++) {
                    var n = path[i];
                    if (n && n.getAttribute && n.getAttribute("data-action")) {
                        self.onAction(n.getAttribute("data-action"), n);
                        return;
                    }
                    if (n === self.host) return;
                }
            });
        },
        show(html, reposition, mouse) {
            const doc = this.win.document;
            let host = doc.getElementById(HOST_ID);
            if (!host) {
                host = doc.createElement("div");
                host.id = HOST_ID;
                host.style.cssText = "position:fixed;top:0;left:0;z-index:2147483647;";
                doc.body.appendChild(host);
                const shadow = host.attachShadow({
                    mode: "open"
                });
                const style = doc.createElement("style");
                style.textContent = PANEL_CSS;
                shadow.appendChild(style);
                const wrap = doc.createElement("div");
                wrap.className = "panel";
                wrap.innerHTML = '<div class="hd" data-ref="drag">' + '<button class="lock" data-action="lock" title="锁定后点击窗口外不会关闭">' + '<svg class="i-off" viewBox="0 0 24 24" fill-rule="evenodd" clip-rule="evenodd">' + '<path d="M11 10v-4c0-2.76-2.24-5-5-5s-5 2.24-5 5v2h-1v-2c0-3.312 2.689-6 6-6s6 2.689 6 6v4h10v14h-18v-14h7zm10 1h-16v12h16v-12z"/></svg>' + '<svg class="i-on" viewBox="0 0 24 24" fill-rule="evenodd" clip-rule="evenodd">' + '<path d="M6 6c0-3.311 2.689-6 6-6s6 2.688 6 6v4h3v14h-18v-14h3v-4zm14 5h-16v12h16v-12zm-13-5v4h10v-4c0-2.76-2.24-5-5-5s-5 2.24-5 5z"/></svg>' + "</button>" + '<img class="logo" src="' + LOGO + '" alt="" />' + '<span class="title">AI 智脑 Pro × 划词搜题</span>' + '<span class="sp"></span>' + '<button data-action="settings" data-ref="settings-btn">设置</button>' + '<button class="close" data-action="close">×</button>' + '</div><div class="bd" data-ref="body"></div>';
                shadow.appendChild(wrap);
                this.bindShell(shadow, wrap);
                host._shadow = shadow;
                // 面板创建后立即应用主题
                this._applyTheme(host, shadow);
            }
            this.host = host;
            const shadow = host._shadow || host.shadowRoot;
            this.body = shadow.querySelector("[data-ref=body]");
            this.body.innerHTML = html;
            this.syncHeader(shadow);
            // 每次 show 也同步主题
            this._applyTheme(host, shadow);
            const locked = config.auto_close === false;
            if (!host.style.left && locked && lockPos.get()) {
                this.applyLockPos(host);
            } else if (reposition && !locked || !host.style.left) {
                this.position(host, mouse);
            }
            const wasHidden = host.style.display !== "block";
            host.style.display = "block";
            const wrap2 = shadow.querySelector(".panel");
            if (wasHidden) {
                wrap2.classList.remove("in");
                void wrap2.offsetWidth;
            }
            wrap2.classList.add("in");
        },
        bindShell(shadow, wrap) {
            const self = this;
            // 显式绑定 wrap 内所有 [data-action] 按钮的 click（包括标题栏的设置/关闭按钮）
            const bindButtons = function(root) {
                const btns = root.querySelectorAll('[data-action]');
                for (let i = 0; i < btns.length; i++) {
                    (function(btn) {
                        if (btn._cxaiBound) return;
                        btn._cxaiBound = true;
                        btn.addEventListener('click', function(e) {
                            e.stopPropagation();
                            if (self.onAction) self.onAction(btn.getAttribute('data-action'), btn);
                        }, true);
                    })(btns[i]);
                }
            };
            bindButtons(wrap);
            shadow._bindButtons = bindButtons;  // 供 setBody 后调用
            shadow.addEventListener("change", function(e) {
                const key = e.target.getAttribute && e.target.getAttribute("data-config");
                if (key) setConfig(key, e.target.checked);
            });
            const drag = wrap.querySelector("[data-ref=drag]");
            const doc = this.win.document;
            drag.addEventListener("mousedown", function(e) {
                if (e.target.closest("[data-action]")) return;
                e.preventDefault();
                e.stopPropagation();
                const host = self.host;
                const sx = e.clientX, sy = e.clientY;
                const ox = host.offsetLeft, oy = host.offsetTop;
                let dragging = true;
                function move(ev) {
                    if (!dragging) return;
                    ev.preventDefault();
                    ev.stopPropagation();
                    host.style.left = (ox + ev.clientX - sx) + "px";
                    host.style.top = (oy + ev.clientY - sy) + "px";
                }
                function up(ev) {
                    if (!dragging) return;
                    dragging = false;
                    ev.preventDefault();
                    ev.stopPropagation();
                    doc.removeEventListener("mousemove", move, true);
                    doc.removeEventListener("mouseup", up, true);
                    if (config.auto_close === false) self.saveLockPos();
                }
                // capture phase 确保在主脚本之前接收 mousemove/mouseup
                doc.addEventListener("mousemove", move, true);
                doc.addEventListener("mouseup", up, true);
            }, true);
        },
        syncHeader(shadow) {
            shadow.querySelector(".lock").classList.toggle("on", config.auto_close === false);
        },
        saveLockPos() {
            if (!this.host) return;
            lockPos.set({
                left: this.host.offsetLeft,
                top: this.host.offsetTop,
                fixed: !!config.fixed_modal
            });
        },
        applyLockPos(host) {
            const p = lockPos.get();
            const win = this.win;
            host.style.position = config.fixed_modal ? "fixed" : "absolute";
            const x = Math.min(Math.max(0, p.left), Math.max(0, win.innerWidth - 60));
            let y = Math.max(0, p.top);
            if (config.fixed_modal) y = Math.min(y, Math.max(0, win.innerHeight - 40));
            host.style.left = x + "px";
            host.style.top = y + "px";
        },
        _applyTheme(host, shadow) {
            try {
                var t = (localStorage.getItem('cxaiSetting.theme') || 'auto');
                var resolved = t;
                if (t === 'auto') resolved = window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
                var wrap = shadow.querySelector('.panel');
                if (wrap) wrap.classList.toggle('dark', resolved === 'dark');
            } catch (e) {}
        },
        toPanelCoords(mouse) {
            let x = mouse.x, y = mouse.y;
            try {
                let w = unsafeWindow;
                while (w !== this.win && w.frameElement) {
                    const r = w.frameElement.getBoundingClientRect();
                    x += r.left;
                    y += r.top;
                    w = w.parent;
                }
            } catch (e) { console.warn("[AI智脑Pro] 异常:", e && e.message || 'error'); }
            return {
                x: x,
                y: y
            };
        },
        position(host, mouse) {
            const win = this.win;
            const m = mouse ? this.toPanelCoords(mouse) : {
                x: win.innerWidth / 2 - 200,
                y: 80
            };
            const w = 400, h = 320, gap = 20;
            let x = m.x + gap;
            if (x + w > win.innerWidth) x = Math.max(8, m.x - w - gap);
            let y = m.y - h - gap;
            if (y < 0) y = m.y + gap;
            if (y + h > win.innerHeight) y = Math.max(8, win.innerHeight - h - gap);
            host.style.position = config.fixed_modal ? "fixed" : "absolute";
            if (!config.fixed_modal) {
                x += win.pageXOffset;
                y += win.pageYOffset;
            }
            host.style.left = x + "px";
            host.style.top = y + "px";
        },
        setBody(html) {
            if (this.body) {
                this.body.innerHTML = html;
                // 调用 bindShell 注册的 bindButtons 函数，重新绑定新按钮
                const shadow = this.host && (this.host._shadow || this.host.shadowRoot);
                if (shadow && shadow._bindButtons) shadow._bindButtons(this.body);
            }
        },
        bodyHtml() {
            return this.body ? this.body.innerHTML : "";
        },
        isVisible() {
            return !!(this.host && this.host.style.display === "block");
        },
        setSettingsLabel(text) {
            const shadow = this.host && (this.host._shadow || this.host.shadowRoot);
            const btn = shadow && shadow.querySelector("[data-ref=settings-btn]");
            if (btn) btn.textContent = text;
        },
        query(sel) {
            return this.body ? this.body.querySelector(sel) : null;
        },
        close() {
            if (this.host) this.host.style.display = "none";
            if (this.onAction) this.onAction("_closed");
        },
        toggleLock() {
            setConfig("auto_close", !config.auto_close);
            if (config.auto_close === false) this.saveLockPos(); else lockPos.clear();
            const shadow = this.host && (this.host._shadow || this.host.shadowRoot);
            if (shadow) this.syncHeader(shadow);
        }
    };
    function esc(s) {
        return String(s === undefined || s === null ? "" : s).replace(/[&<>"']/g, function(c) {
            return {
                "&": "&amp;",
                "<": "&lt;",
                ">": "&gt;",
                '"': "&quot;",
                "'": "&#39;"
            }[c];
        });
    }
    const TYPE_NAMES = {
        0: "单选题",
        1: "多选题",
        2: "填空题",
        3: "判断题",
        4: "简答题",
        5: "名词解释",
        6: "论述题",
        7: "计算题",
        8: "其它",
        9: "分录题",
        10: "资料题",
        11: "连线题",
        13: "排序题",
        14: "完形填空",
        15: "阅读理解",
        18: "口语题",
        19: "听力题"
    };
    function toCN(num) {
        const d = [ "零", "一", "二", "三", "四", "五", "六", "七", "八", "九" ];
        if (num < 10) return d[num];
        if (num < 20) return num === 10 ? "十" : "十" + d[num % 10];
        return d[Math.floor(num / 10)] + "十" + (num % 10 ? d[num % 10] : "");
    }
    const ANS_ICON = '<svg viewBox="0 0 24 24" fill="none"><circle cx="12" cy="12" r="10" fill="#527aef"/>' + '<path d="M7.5 12.5l3 3 6-6.5" stroke="#fff" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>';
    function searchBar(word) {
        return '<div class="searchbar">' + '<textarea data-ref="word" placeholder="请输入待搜索题目">' + esc(word) + "</textarea>" + '<button class="btn" data-action="search">搜索</button>' + '<button class="btn ghost" data-action="ai-search" style="margin-top:8px;">AI 搜题</button>' + "</div>";
    }
    function loading() {
        return '<div class="center"><span class="spin"></span><div class="tip">正在搜索中…</div></div>';
    }
    function results(data) {
        let html = searchBar(data.question || "");
        const list = data.list || [];
        if (!list.length) {
            html += '<div class="empty">暂时没有搜索到这道题哦<br>可修改题干后重试</div>';
            return html;
        }
        for (let i = 0; i < list.length; i++) {
            const it = list[i];
            const answers = it.answer || [];
            let opts = "";
            for (let j = 0; j < (it.options || []).length; j++) {
                const o = it.options[j];
                const letter = String.fromCharCode(65 + j);
                const hit = answers.indexOf(o) !== -1 || answers.indexOf(letter) !== -1;
                opts += '<div class="opt' + (hit ? " hit" : "") + '">' + letter + ". " + esc(o) + "</div>";
            }
            html += '<div class="item">' + '<div class="ttl-row">' + '<span class="ttl">题目' + toCN(i + 1) + '<span class="bar"></span></span>' + '<span class="badge">' + (TYPE_NAMES[it.type] || "其它") + "</span>" + "</div>" + '<div class="q">' + esc(it.question) + "</div>" + opts + (answers.length ? '<div class="ans-hd">' + ANS_ICON + "答案</div>" + '<div class="ans"><b>' + esc(answers.join("；")) + "</b></div>" : "") + "</div>";
        }
        return html;
    }
    function manual() {
        return searchBar("") + '<div class="empty">输入题目后点击搜索</div>';
    }
    function login(qrImage) {
        return '<div class="center">' + '<div class="tip">微信扫码关注公众号即可登录</div>' + '<img class="qr" src="' + esc(qrImage) + '" alt="登录二维码" />' + '<div class="sub">扫码后自动登录并继续搜题</div>' + "</div>";
    }
    function pay(resp, showAiSearch) {
        let html = '<div class="center"><div class="tip">' + esc(resp.tip || "搜题次数已用完") + "</div></div>";
        if (resp.needMember) {
            html += '<div class="plans">' + '<div class="plan" data-action="buy" data-index="1"><div class="nm">体验 1 天</div><div class="pr">¥1</div></div>' + '<div class="plan" data-action="buy" data-index="2"><div class="nm">会员 30 天</div><div class="pr">¥9.9</div></div>' + '<div class="plan" data-action="buy" data-index="3"><div class="nm">年卡会员</div><div class="pr">¥29.9</div></div>' + "</div>";
        } else {
            html += '<button class="btn block" data-action="unlock">¥1 解除当天限制</button>';
        }
        if (showAiSearch) {
            html += '<button class="btn ghost block" data-action="ai-search-fallback" style="margin-top:8px;">使用 AI 搜题</button>';
        }
        return html;
    }
    function payQR(order) {
        return '<div class="center">' + '<div class="tip">微信扫码支付</div>' + '<div class="amount">¥' + esc(order.amount) + "</div>" + '<img class="qr" src="' + esc(order.codeUrl) + '" alt="支付二维码" />' + '<div class="sub">支付成功后自动继续搜题</div>' + "</div>";
    }
    function upgrade(resp) {
        return '<div class="center">' + '<div class="tip">' + esc(resp.tip || "当前脚本版本过低，请升级") + "</div>" + '<button class="btn block" data-action="open-url" data-url="' + esc(resp.updateUrl || "") + '">前往升级</button>' + "</div>";
    }
    function message(text) {
        return '<div class="center"><div class="tip">' + esc(text) + "</div>" + '<button class="btn ghost block" data-action="search">重试</button></div>';
    }
    const SETTING_ITEMS = [ {
        key: "auto_search",
        name: "划词后自动搜题",
        desc: "打开后划词直接搜题；关闭则先显示搜题图标，点击图标再搜"
    }, {
        key: "cut_search",
        name: "截图搜题",
        desc: "同时按下 T+H，框选题目区域 OCR 识别后搜题，解决无法复制的页面"
    }, {
        key: "remove_limit",
        name: "解除网站的禁止复制限制",
        desc: "解除部分网站禁止划词/复制的限制，如有冲突可关闭<em>（刷新页面后生效）</em>"
    }, {
        key: "fixed_modal",
        name: "基于浏览器窗口定位",
        desc: "搜索窗口固定于浏览器窗口，不随页面滚动"
    }, {
        key: "out_iframe",
        name: "寻找最外层 iframe",
        desc: "搜题窗口悬浮到最外层，可��窗口拖动；个别网站不显示窗口时请关闭<em>（刷新页面后生效）</em>"
    } ];
    function settings(config, user) {
        let html = "";
        for (let i = 0; i < SETTING_ITEMS.length; i++) {
            const it = SETTING_ITEMS[i];
            html += '<label class="setting-row">' + '<input type="checkbox" data-config="' + it.key + '"' + (config[it.key] ? " checked" : "") + " />" + '<span><span class="nm">' + it.name + '</span><div class="desc">' + it.desc + "</div></span>" + "</label>";
        }
        if (user && (user.name || user.uid)) {
            html += '<div class="account-row">' + '<span class="acct">' + esc(user.name || "已登录") + (user.uid ? '<span class="uid">ID ' + esc(user.uid) + "</span>" : "") + "</span>" + '<button class="link-btn" data-action="logout">退出登录</button>' + "</div>";
        } else {
            html += '<div class="account-row"><span class="uid">未登录</span></div>';
        }
        return html;
    }
    let lastWord = "";
    let lastMouse = null;
    let _aiRetryIdx = 0;
    let _aiRetrySequenceKey = '';
    let _aiSearchRequestId = 0;
    let pollTimer = null;
    let inSettings = false;
    let prevHtml = "";
    function stopPoll() {
        if (pollTimer) {
            clearInterval(pollTimer);
            pollTimer = null;
        }
    }
    function exitSettings() {
        if (!inSettings) return;
        inSettings = false;
        panel.setSettingsLabel("设置");
    }
    function initApp() {
        panel.init(function(action, el) {
            console.log('[AI智脑Pro] action 收到:', action);
            if (action === "_closed" || action === "close") {
                _aiSearchRequestId++;
                stopPoll();
                if (typeof cxaiPrivateBridge !== 'undefined' && cxaiPrivateBridge.cancelAnswer) cxaiPrivateBridge.cancelAnswer(true, '搜题窗口已关闭，请求已取消');
                if (action === "close") panel.close();
                return;
            }
            if (action === "lock") return panel.toggleLock();
            if (action === "open-home") return window.open("https://www.itihey.com");
            if (action === "open-url") return window.open(el.getAttribute("data-url") || "https://www.itihey.com");
            if (action === "settings") return openSettings();
            if (action === "logout") {
                auth.clear();
                return showLogin();
            }
            if (action === "search") {
                console.log('[AI智脑Pro] 触发 search');
                const ta = panel.query("[data-ref=word]");
                const word = ta ? ta.value.trim() : lastWord;
                console.log('[AI智脑Pro] search word:', word);
                if (word) search(word);
                return;
            }
            if (action === "ai-search") {
                console.log('[AI智脑Pro] 触发 ai-search');
                const ta = panel.query("[data-ref=word]");
                const word = ta ? ta.value.trim() : lastWord;
                console.log('[AI智脑Pro] aiSearch word:', word);
                if (word) aiSearch(word);
                return;
            }
            if (action === "ai-search-fallback") {
                console.log('[AI智脑Pro] 触发 ai-search-fallback');
                if (lastWord) aiSearch(lastWord);
                else panel.setBody(message('请先输入题目'));
                return;
            }
            if (action === "ai-retry") {
                if (lastWord) aiSearch(lastWord, true);
                else panel.setBody(message('请先输入题目'));
                return;
            }
            if (action === "buy") return createOrder(api.getPayUrl(el.getAttribute("data-index")));
            if (action === "unlock") return createOrder(api.unlockLimit());
        });
    }
    function search(word, mouse) {
        if (!word) return;
        _aiSearchRequestId++;
        if (typeof cxaiPrivateBridge !== 'undefined' && cxaiPrivateBridge.cancelAnswer) cxaiPrivateBridge.cancelAnswer(true, '题目已切换，旧请求已取消');
        lastWord = word;
        if (mouse) lastMouse = mouse;
        _aiRetryIdx = 0;  // 新搜索重置模型切换索引
        stopPoll();
        exitSettings();
        panel.show(loading(), !!mouse, lastMouse);
        api.queryAnswer(word).then(function(res) {
            if (res.needUpgrade) return panel.setBody(upgrade(res));
            if (res.needPay) {
                console.log('[AI智脑Pro] 题库额度用完，显示付费弹窗 + AI 搜题选项');
                panel.setBody(pay(res, true));
                return;
            }
            panel.setBody(results(res));
        }).catch(function(err) {
            if (err instanceof NeedLoginError) return showLogin();
            panel.setBody(message(err && err.message || '搜索失败'));
        });
    }
    function aiSearch(word, continueModels) {
        if (!word) return;
        if (!continueModels || word !== lastWord) {
            _aiRetryIdx = 0;
            _aiRetrySequenceKey = '';
        }
        var requestId = ++_aiSearchRequestId;
        lastWord = word;
        stopPoll();
        exitSettings();
        panel.show(loading(), false);
        
        var _getAns = cxaiPrivateBridge.getAnswer;
        if (typeof _getAns !== 'function') {
            return panel.setBody(message('AI 搜题功能未就绪，请刷新页面'));
        }

        _getAns(0, word, 0, true, { index: _aiRetryIdx, sequenceKey: _aiRetrySequenceKey }).then(function(ans) {
            if (requestId !== _aiSearchRequestId) return;
            _aiRetryIdx = ans && typeof ans._nextModelIndex === 'number' ? ans._nextModelIndex : _aiRetryIdx + 1;
            _aiRetrySequenceKey = ans && ans._sequenceKey || _aiRetrySequenceKey;
            var html = searchBar(word);
            var answerText = (ans && typeof ans === 'object') ? (ans._answer || ans._thinking || '') : String(ans || '');
            if (answerText) {
                html += '<div class="item"><div class="ttl-row"><span class="ttl">AI 详细解析<span class="bar"></span></span></div>' +
                    '<div class="ans"><b>' + esc(answerText) + '</b></div></div>';
                if (ans && ans._modelLabel) html += '<div class="empty">实际模型：' + esc(ans._modelLabel) + '</div>';
                if (!ans || typeof ans._modelCount !== 'number' || _aiRetryIdx < ans._modelCount) {
                    html += '<button class="btn ghost block" data-action="ai-retry" style="margin-top:6px">换个模型重试</button>';
                } else html += '<div class="empty">已使用全部启用模型，可重新搜索或调整模型配置</div>';
            } else {
                html += '<div class="empty">AI 未返回有效答案</div>';
            }
            panel.setBody(html);
        }).catch(function(err) {
            if (requestId !== _aiSearchRequestId) return;
            panel.setBody(message(err && err.message || 'AI 搜题失败'));
        });
    }
    function openManual() {
        stopPoll();
        exitSettings();
        panel.show(manual(), true, lastMouse);
    }
    function openSettings() {
        stopPoll();
        if (inSettings && panel.isVisible()) return closeSettings();
        if (!inSettings) prevHtml = panel.bodyHtml();
        inSettings = true;
        panel.show(settings(config, {
            name: auth.name(),
            uid: auth.uid()
        }), false);
        panel.setSettingsLabel("返回");
        if (auth.token()) {
            api.profile().then(function(p) {
                auth.save(auth.token(), p.name || "", p.id || "");
                if (inSettings) panel.setBody(settings(config, {
                    name: auth.name(),
                    uid: auth.uid()
                }));
            }).catch(function() {
                // profile 拉取失败（token 过期/网络异常）时静默降级，保留本地缓存昵称
            });
        }
    }
    function closeSettings() {
        inSettings = false;
        panel.show(prevHtml || manual(), false);
        panel.setSettingsLabel("设置");
    }
    function showLogin() {
        stopPoll();
        exitSettings();
        panel.show(loading(), false);
        api.loginQR().then(function(qr) {
            panel.setBody(login(qr.image));
            pollTimer = setInterval(function() {
                api.loginCheck(qr.id).then(function(r) {
                    // 兼容多种响应格式: {status:"success",token} / {status:1,token} / {code:0,data:{token}} 等
                    var token = r.token || (r.data && r.data.token);
                    if (!token) return;
                    var ok = (r.status === "success" || r.status === 1 || r.status === true || r.code === 0 || r.code === 200);
                    if (!ok) return;
                    stopPoll();
                    auth.save(token, "");
                    api.profile().then(function(p) {
                        auth.save(token, p.name || "已登录", p.id || "");
                    }).catch(function() {
                        // profile 拉取失败不阻塞登录流程，继续进入搜题
                    }).then(function() {
                        if (lastWord) search(lastWord); else openManual();
                    });
                }).catch(function(err) {
                    // 单次轮询失败不中断，只有 NeedLoginError 才中断
                    if (err && err.name === "NeedLoginError") { stopPoll(); showLogin(); }
                });
            }, 1500);
        }).catch(function(err) {
            panel.setBody(message(err.message));
        });
    }
    function createOrder(orderPromise) {
        stopPoll();
        panel.setBody(loading());
        orderPromise.then(function(order) {
            if (!order.order_no) throw new Error(order.tip || "下单失败，请稍后再试");
            panel.setBody(payQR(order));
            pollTimer = setInterval(function() {
                api.payStatus(order.order_no).then(function(r) {
                    // 兼容多种响应格式: status=1 / status="success" / code=0 等
                    if (r.status === 1 || r.status === "success" || r.status === true || r.code === 0 || r.code === 200) {
                        stopPoll();
                        if (lastWord) search(lastWord); else openManual();
                    }
                }).catch(function(err) {
                    if (err && err.name === "NeedLoginError") { stopPoll(); showLogin(); }
                });
            }, 3000);
        }).catch(function(err) {
            if (err instanceof NeedLoginError) return showLogin();
            panel.setBody(message(err.message));
        });
    }
    const ICON_ID = "hc-search-icon";
    function initSelection(onSearch) {
        const icon = document.createElement("img");
        icon.id = ICON_ID;
        icon.src = LOGO;
        icon.setAttribute("style", "all:initial;position:absolute;z-index:2147483647;display:none;width:50px;height:50px;" + "cursor:pointer;user-select:none;border-radius:50%;" + "filter:drop-shadow(0 4px 10px rgba(82,122,239,.4));" + "transition:transform .15s ease-out;");
        icon.addEventListener("mouseenter", function() {
            icon.style.transform = "scale(1.1)";
        });
        icon.addEventListener("mouseleave", function() {
            icon.style.transform = "";
        });
        document.body.appendChild(icon);
        function hideIcon() {
            icon.style.display = "none";
        }
        icon.addEventListener("mousedown", function(e) {
            e.preventDefault();
            e.stopPropagation();
        });
        icon.addEventListener("click", function(e) {
            e.stopPropagation();
            const text = window.getSelection().toString().trim();
            hideIcon();
            if (text) onSearch(text, {
                x: e.clientX,
                y: e.clientY
            });
        });
        let selecting = false;
        document.addEventListener("selectionchange", function() {
            selecting = true;
        });
        document.addEventListener("mousedown", function(e) {
            selecting = false;
            if (e.target !== icon && !icon.contains(e.target)) hideIcon();
        });
        document.addEventListener("mouseup", function(e) {
            setTimeout(function() {
                if (!selecting) return;
                if (e.target === icon || icon.contains(e.target)) return;
                if (e.target.id === HOST_ID) return;
                const tag = e.target.tagName;
                if (tag === "INPUT" || tag === "TEXTAREA") return;
                const text = window.getSelection().toString().trim();
                if (!text) return;
                selecting = false;
                if (config.auto_search) {
                    onSearch(text, {
                        x: e.clientX,
                        y: e.clientY
                    });
                } else {
                    icon.style.display = "block";
                    icon.style.left = e.pageX + "px";
                    icon.style.top = e.pageY + 12 + "px";
                }
            }, 1);
        });
    }
    const OVERLAY_HTML = '<div class="hc-jietu" style="position:fixed;top:0;left:0;z-index:2147483646;width:100%;height:100%;">' + '<div class="hc-jietu-box" style="width:0;height:0;outline:1px solid #159ae1;position:relative;' + 'box-shadow:0 0 0 65535px rgba(0,0,0,.5);pointer-events:none;"></div>' + '<div class="hc-jietu-tip" style="min-width:333px;font-size:20px;line-height:56px;top:64px;color:#fff;' + "white-space:nowrap;text-align:center;background:#000000a3;border-radius:8px;position:fixed;left:50%;" + 'transform:translate(-50%,-50%);">请框选想要搜索的题目，Esc 取消</div></div>';
    function initCutSearch(onText) {
        const keys = {};
        let overlay = null, box = null, dragging = false, sx = 0, sy = 0;
        let captureEpoch = 0, captureController = null;
        function cleanup() {
            dragging = false;
            document.removeEventListener("mousedown", down);
            document.removeEventListener("mousemove", move);
            document.removeEventListener("mouseup", up);
            document.removeEventListener("mouseleave", cleanup);
            if (overlay) {
                overlay.remove();
                overlay = null;
                box = null;
            }
        }
        function down(e) {
            if (!box) return;
            dragging = true;
            sx = e.clientX;
            sy = e.clientY;
            box.style.left = sx + "px";
            box.style.top = sy + "px";
            box.style.width = "0px";
            box.style.height = "0px";
        }
        function move(e) {
            if (!dragging || !box) return;
            const tip = overlay.querySelector(".hc-jietu-tip");
            if (tip) tip.style.display = "none";
            box.style.left = Math.min(e.clientX, sx) + "px";
            box.style.top = Math.min(e.clientY, sy) + "px";
            box.style.width = Math.abs(e.clientX - sx) + "px";
            box.style.height = Math.abs(e.clientY - sy) + "px";
        }
        function toast(msg) {
            const t = document.createElement("div");
            t.textContent = msg;
            t.setAttribute("style", "all:initial;position:fixed;left:50%;top:64px;transform:translateX(-50%);" + "z-index:2147483647;background:#000000a3;color:#fff;font-size:14px;" + "padding:10px 16px;border-radius:8px;");
            document.body.appendChild(t);
            setTimeout(function() {
                t.remove();
            }, 2500);
        }
        const TAINT_TAGS = {
            VIDEO: 1,
            CANVAS: 1,
            EMBED: 1,
            OBJECT: 1
        };
        const MEDIA_TAGS = {
            VIDEO: 1,
            CANVAS: 1,
            EMBED: 1,
            OBJECT: 1,
            AUDIO: 1,
            IMG: 1,
            PICTURE: 1,
            SVG: 1,
            IMAGE: 1,
            IFRAME: 1,
            FRAME: 1
        };
        function render(left, top, width, height, stripMedia) {
            return html2canvas(document.body, {
                x: left + window.pageXOffset,
                y: top + window.pageYOffset,
                width: width,
                height: height,
                useCORS: true,
                logging: false,
                ignoreElements: function(el) {
                    const t = (el.tagName || "").toUpperCase();
                    return stripMedia ? !!MEDIA_TAGS[t] : !!TAINT_TAGS[t];
                }
            }).then(function(canvas) {
                return canvas.toDataURL("image/jpeg", .8).replace("data:image/jpeg;base64,", "");
            });
        }
        function capture(left, top, width, height, mouse) {
            if (!config.cut_search) return;
            const epoch = ++captureEpoch;
            if (captureController) captureController.abort();
            const controller = captureController = new AbortController();
            const active = () => config.cut_search && epoch === captureEpoch && !controller.signal.aborted;
            render(left, top, width, height, false).catch(function() {
                if (!active()) return null;
                return render(left, top, width, height, true);
            }).then(function(b64) {
                if (!active() || !b64) return;
                return ocrBase64(b64, controller.signal).then(function(txt) {
                    if (!active()) return;
                    if (txt) onText(txt, mouse); else toast("未识别到文字，请重新框选");
                }, function() {
                    if (!active()) return;
                    // OCR 失败与截图失败分开归因，避免两条 toast 同时弹出
                    toast("OCR 服务请求失败，请稍后重试");
                });
            }).catch(function(err) {
                if (!active()) return;
                toast("页面截图失败：" + (err && err.message || "未知原因"));
                console.warn("[AI智脑Pro] Promise异常:", err && err.message);
            });
        }
        const MSG = "hc-cut-shot", ACK = "hc-cut-ack";
        let ackTimer = null;
        _cxaiCancelCutSearch = function () {
            captureEpoch++;
            if (captureController) captureController.abort();
            captureController = null;
            if (ackTimer !== null) clearTimeout(ackTimer);
            ackTimer = null;
            for (const key in keys) delete keys[key];
            cleanup();
        };
        window.addEventListener("message", function(ev) {
            const d = ev.data;
            if (!d || typeof d !== "object") return;
            if (config.cut_search && d.type === MSG && typeof d.left === "number" && typeof d.top === "number" && typeof d.width === "number" && typeof d.height === "number") {
                try {
                    ev.source.postMessage({
                        type: ACK
                    }, "*");
                } catch (err) { console.warn("[AI智脑Pro] 异常:", err && err.message || 'error'); }
                capture(d.left, d.top, d.width, d.height, {
                    x: d.left + d.width / 2,
                    y: d.top + d.height / 2
                });
            } else if (d.type === ACK && ackTimer) {
                clearTimeout(ackTimer);
                ackTimer = null;
            }
        });
        function up(e) {
            if (!config.cut_search) { cleanup(); return; }
            if (!box || box.offsetWidth <= 0 || box.offsetHeight <= 0) {
                cleanup();
                return;
            }
            const rect = box.getBoundingClientRect();
            cleanup();
            let left = rect.left, top = rect.top, frameWin = null;
            try {
                let el = document.elementFromPoint(left + rect.width / 2, top + rect.height / 2);
                while (el && el.tagName === "IFRAME" && el.contentDocument) {
                    const fr = el.getBoundingClientRect();
                    left -= fr.left + el.clientLeft;
                    top -= fr.top + el.clientTop;
                    frameWin = el.contentWindow;
                    el = el.contentDocument.elementFromPoint(left + rect.width / 2, top + rect.height / 2);
                }
            } catch (err) {
                frameWin = null;
            }
            if (frameWin && frameWin !== window) {
                frameWin.postMessage({
                    type: MSG,
                    left: left,
                    top: top,
                    width: rect.width,
                    height: rect.height
                }, "*");
                ackTimer = setTimeout(function() {
                    ackTimer = null;
                    capture(rect.left, rect.top, rect.width, rect.height, {
                        x: e.clientX,
                        y: e.clientY
                    });
                }, 600);
            } else {
                capture(rect.left, rect.top, rect.width, rect.height, {
                    x: e.clientX,
                    y: e.clientY
                });
            }
        }
        function keyName(e) {
            const m = /^Key([A-Z])$/.exec(e.code || "");
            return m ? m[1] : (e.key || "").toUpperCase();
        }
        document.addEventListener("keyup", function(e) {
            delete keys[keyName(e)];
        }, true);
        window.addEventListener("blur", function() {
            for (const k in keys) { if (keys.hasOwnProperty(k)) delete keys[k]; }
        });
        document.addEventListener("keydown", function(e) {
            keys[keyName(e)] = true;
            if (config.cut_search && keys.T && keys.H && !overlay) {
                overlay = document.createElement("div");
                overlay.innerHTML = OVERLAY_HTML;
                document.body.appendChild(overlay);
                box = overlay.querySelector(".hc-jietu-box");
                document.addEventListener("mousedown", down);
                document.addEventListener("mousemove", move);
                document.addEventListener("mouseup", up);
                document.addEventListener("mouseleave", cleanup);
            } else if ((e.key === "Escape" || e.code === "Escape") && overlay) {
                cleanup();
            }
        }, true);
    }
    function removeLimit() {
        const isCxHost = /(?:^|\.)chaoxing\.com$/i.test(location.hostname);
        if (isCxHost) {
            setTimeout(function() {
                try {
                    if (unsafeWindow.UEDITOR_CONFIG) {
                        unsafeWindow.UEDITOR_CONFIG.scaleEnabled = false;
                    }
                } catch (e) { console.warn("[AI智脑Pro] 异常:", e && e.message || 'error'); }
            }, 2e3);
        }
        if (isCxHost && (location.href.indexOf("newMooc=true") !== -1 || location.pathname.indexOf("exam/test/reVersionPaperMarkContentNew") !== -1)) {
            setTimeout(function() {
                if (document.body) document.body.removeAttribute("onselectstart");
                document.documentElement.style.userSelect = "unset";
                try {
                    if (unsafeWindow.UE && unsafeWindow.UE.EventBase && unsafeWindow.UE.EventBase.prototype) {
                        unsafeWindow.UE.EventBase.prototype.fireEvent = function() {
                            return null;
                        };
                    }
                } catch (e) { console.warn("[AI智脑Pro] 异常:", e && e.message || 'error'); }
            }, 2e3);
        }
    }
    function parseFont(buf) {
        const rU = o => buf[o] << 8 | buf[o + 1];
        const rS = o => {
            const v = rU(o);
            return v & 32768 ? v - 65536 : v;
        };
        const rUint = o => (buf[o] << 24 | buf[o + 1] << 16 | buf[o + 2] << 8 | buf[o + 3]) >>> 0;
        const num = rU(4);
        let p = 12;
        const T = {};
        for (let i = 0; i < num; i++) {
            const tag = String.fromCharCode(buf[p], buf[p + 1], buf[p + 2], buf[p + 3]);
            T[tag] = {
                off: rUint(p + 8),
                len: rUint(p + 12)
            };
            p += 16;
        }
        if (!T.glyf || !T.loca || !T.maxp || !T.head || !T.cmap) return null;
        const numGlyphs = rU(T.maxp.off + 4);
        const longLoca = rS(T.head.off + 50) !== 0;
        const loca = [];
        const lo = T.loca.off;
        for (let i = 0; i <= numGlyphs; i++) loca.push(longLoca ? rUint(lo + i * 4) : rU(lo + i * 2) * 2);
        const cm = T.cmap.off, nt = rU(cm + 2);
        let f4 = -1;
        for (let i = 0; i < nt; i++) {
            const off = rUint(cm + 4 + i * 8 + 4);
            if (rU(cm + off) === 4) {
                f4 = cm + off;
                break;
            }
        }
        const map = {};
        if (f4 >= 0) {
            const segX2 = rU(f4 + 6), segC = segX2 / 2;
            const endO = f4 + 14, startO = endO + segX2 + 2, deltaO = startO + segX2, rangeO = deltaO + segX2;
            for (let s = 0; s < segC; s++) {
                const end = rU(endO + s * 2), start = rU(startO + s * 2), delta = rU(deltaO + s * 2), ro = rU(rangeO + s * 2);
                if (start === 65535) continue;
                for (let ch = start; ch <= end; ch++) {
                    let g;
                    if (ro === 0) g = ch + delta & 65535; else {
                        const gi = rU(rangeO + s * 2 + ro + (ch - start) * 2);
                        g = gi === 0 ? 0 : gi + delta & 65535;
                    }
                    if (g) map[ch] = g;
                }
            }
        }
        return {
            buf: buf,
            rU: rU,
            rS: rS,
            T: T,
            loca: loca,
            numGlyphs: numGlyphs,
            map: map
        };
    }
    function parseGlyf(F, g) {
        const {
            buf,
            rU,
            rS,
            T,
            loca
        } = F;
        if (loca[g] === loca[g + 1]) return null;
        let o = T.glyf.off + loca[g];
        const gl = {};
        gl.noc = rS(o);
        o += 2;
        gl.xMin = rS(o);
        o += 2;
        gl.yMin = rS(o);
        o += 2;
        gl.xMax = rS(o);
        o += 2;
        gl.yMax = rS(o);
        o += 2;
        if (gl.xMin >= gl.xMax || gl.yMin >= gl.yMax) return null;
        if (gl.noc > 0) {
            gl.endPts = [];
            for (let i = 0; i < gl.noc; i++) {
                gl.endPts.push(rU(o));
                o += 2;
            }
            const il = rU(o);
            o += 2;
            if (buf.length - o < il) return null;
            o += il;
            const cn = gl.endPts[gl.noc - 1] + 1;
            gl.flags = [];
            for (let i = 0; i < cn; i++) {
                const f = buf[o++];
                gl.flags.push(f);
                if (f & 8) {
                    let r = buf[o++];
                    for (let j = 0; j < r; j++) {
                        gl.flags.push(f);
                        i++;
                    }
                }
            }
            gl.xs = [];
            for (let i = 0; i < cn; i++) {
                const i8 = (gl.flags[i] & 2) !== 0, sm = (gl.flags[i] & 16) !== 0;
                if (i8) {
                    gl.xs.push(sm ? buf[o] : -buf[o]);
                    o++;
                } else {
                    if (sm) gl.xs.push(0); else {
                        gl.xs.push(rS(o));
                        o += 2;
                    }
                }
            }
            gl.ys = [];
            for (let i = 0; i < cn; i++) {
                const i8 = (gl.flags[i] & 4) !== 0, sm = (gl.flags[i] & 32) !== 0;
                if (i8) {
                    gl.ys.push(sm ? buf[o] : -buf[o]);
                    o++;
                } else {
                    if (sm) gl.ys.push(0); else {
                        gl.ys.push(rS(o));
                        o += 2;
                    }
                }
            }
            let x = 0, y = 0;
            for (let i = 0; i < cn; i++) {
                x += gl.xs[i];
                y += gl.ys[i];
                gl.xs[i] = x;
                gl.ys[i] = y;
            }
        } else {
            gl.parts = [];
            let flags;
            do {
                flags = rU(o);
                o += 2;
                const part = {
                    m: {
                        a: 1,
                        b: 0,
                        c: 0,
                        d: 1,
                        tx: 0,
                        ty: 0
                    },
                    p1: -1,
                    p2: -1
                };
                gl.parts.push(part);
                part.glyphIndex = rU(o);
                o += 2;
                let a1, a2;
                if (flags & 1) {
                    a1 = rS(o);
                    o += 2;
                    a2 = rS(o);
                    o += 2;
                } else {
                    a1 = buf[o] << 24 >> 24;
                    o++;
                    a2 = buf[o] << 24 >> 24;
                    o++;
                }
                if (flags & 2) {
                    part.m.tx = a1;
                    part.m.ty = a2;
                } else {
                    part.p1 = a1;
                    part.p2 = a2;
                }
                const f2 = oo => rS(oo) / 16384;
                if (flags & 8) {
                    part.m.a = part.m.d = f2(o);
                    o += 2;
                } else if (flags & 64) {
                    part.m.a = f2(o);
                    o += 2;
                    part.m.d = f2(o);
                    o += 2;
                } else if (flags & 128) {
                    part.m.a = f2(o);
                    o += 2;
                    part.m.b = f2(o);
                    o += 2;
                    part.m.c = f2(o);
                    o += 2;
                    part.m.d = f2(o);
                    o += 2;
                }
            } while (flags & 32);
        }
        return gl;
    }
    const P = {
        M: (p, x, y) => {
            p.cmds.push("M");
            p.crds.push(x, y);
        },
        L: (p, x, y) => {
            p.cmds.push("L");
            p.crds.push(x, y);
        },
        Q: (p, a, b, c, d) => {
            p.cmds.push("Q");
            p.crds.push(a, b, c, d);
        },
        Z: p => {
            p.cmds.push("Z");
        }
    };
    function drawGlyf(F, g, path) {
        const gl = parseGlyf(F, g);
        if (!gl) return;
        if (gl.noc > -1) simple(gl, path); else compo(F, gl, path);
    }
    function simple(gl, p) {
        for (let c = 0; c < gl.noc; c++) {
            const i0 = c === 0 ? 0 : gl.endPts[c - 1] + 1, il = gl.endPts[c];
            for (let i = i0; i <= il; i++) {
                const pr = i === i0 ? il : i - 1, nx = i === il ? i0 : i + 1;
                const on = gl.flags[i] & 1, prOn = gl.flags[pr] & 1, nxOn = gl.flags[nx] & 1;
                const x = gl.xs[i], y = gl.ys[i];
                if (i === i0) {
                    if (on) {
                        if (prOn) P.M(p, gl.xs[pr], gl.ys[pr]); else {
                            P.M(p, x, y);
                            continue;
                        }
                    } else {
                        if (prOn) P.M(p, gl.xs[pr], gl.ys[pr]); else P.M(p, Math.floor((gl.xs[pr] + x) * .5), Math.floor((gl.ys[pr] + y) * .5));
                    }
                }
                if (on) {
                    if (prOn) P.L(p, x, y);
                } else {
                    if (nxOn) P.Q(p, x, y, gl.xs[nx], gl.ys[nx]); else P.Q(p, x, y, Math.floor((x + gl.xs[nx]) * .5), Math.floor((y + gl.ys[nx]) * .5));
                }
            }
            P.Z(p);
        }
    }
    function compo(F, gl, p) {
        for (let j = 0; j < gl.parts.length; j++) {
            const path = {
                cmds: [],
                crds: []
            };
            const prt = gl.parts[j];
            drawGlyf(F, prt.glyphIndex, path);
            const m = prt.m;
            for (let i = 0; i < path.crds.length; i += 2) {
                const x = path.crds[i], y = path.crds[i + 1];
                p.crds.push(x * m.a + y * m.b + m.tx);
                p.crds.push(x * m.c + y * m.d + m.ty);
            }
            for (let i = 0; i < path.cmds.length; i++) p.cmds.push(path.cmds[i]);
        }
    }
    function glyphToPath(F, g) {
        const path = {
            cmds: [],
            crds: []
        };
        drawGlyf(F, g, path);
        return {
            cmds: path.cmds,
            crds: path.crds
        };
    }
    function md5(s) {
        function rl(n, c) {
            return n << c | n >>> 32 - c;
        }
        function ad(a, b) {
            const l = (a & 65535) + (b & 65535);
            const m = (a >> 16) + (b >> 16) + (l >> 16);
            return m << 16 | l & 65535;
        }
        function cmn(q, a, b, x, s, t) {
            return ad(rl(ad(ad(a, q), ad(x, t)), s), b);
        }
        function ff(a, b, c, d, x, s, t) {
            return cmn(b & c | ~b & d, a, b, x, s, t);
        }
        function gg(a, b, c, d, x, s, t) {
            return cmn(b & d | c & ~d, a, b, x, s, t);
        }
        function hh(a, b, c, d, x, s, t) {
            return cmn(b ^ c ^ d, a, b, x, s, t);
        }
        function ii(a, b, c, d, x, s, t) {
            return cmn(c ^ (b | ~d), a, b, x, s, t);
        }
        const utf8 = unescape(encodeURIComponent(s));
        const n = utf8.length, blks = [];
        for (let i = 0; i < n * 8; i += 8) blks[i >> 5] |= (utf8.charCodeAt(i / 8) & 255) << i % 32;
        blks[n * 8 >> 5] |= 128 << n * 8 % 32;
        blks[(n * 8 + 64 >>> 9 << 4) + 14] = n * 8;
        let a = 1732584193, b = -271733879, c = -1732584194, d = 271733878;
        for (let i = 0; i < blks.length; i += 16) {
            const oa = a, ob = b, oc = c, od = d;
            a = ff(a, b, c, d, blks[i + 0] | 0, 7, -680876936);
            d = ff(d, a, b, c, blks[i + 1] | 0, 12, -389564586);
            c = ff(c, d, a, b, blks[i + 2] | 0, 17, 606105819);
            b = ff(b, c, d, a, blks[i + 3] | 0, 22, -1044525330);
            a = ff(a, b, c, d, blks[i + 4] | 0, 7, -176418897);
            d = ff(d, a, b, c, blks[i + 5] | 0, 12, 1200080426);
            c = ff(c, d, a, b, blks[i + 6] | 0, 17, -1473231341);
            b = ff(b, c, d, a, blks[i + 7] | 0, 22, -45705983);
            a = ff(a, b, c, d, blks[i + 8] | 0, 7, 1770035416);
            d = ff(d, a, b, c, blks[i + 9] | 0, 12, -1958414417);
            c = ff(c, d, a, b, blks[i + 10] | 0, 17, -42063);
            b = ff(b, c, d, a, blks[i + 11] | 0, 22, -1990404162);
            a = ff(a, b, c, d, blks[i + 12] | 0, 7, 1804603682);
            d = ff(d, a, b, c, blks[i + 13] | 0, 12, -40341101);
            c = ff(c, d, a, b, blks[i + 14] | 0, 17, -1502002290);
            b = ff(b, c, d, a, blks[i + 15] | 0, 22, 1236535329);
            a = gg(a, b, c, d, blks[i + 1] | 0, 5, -165796510);
            d = gg(d, a, b, c, blks[i + 6] | 0, 9, -1069501632);
            c = gg(c, d, a, b, blks[i + 11] | 0, 14, 643717713);
            b = gg(b, c, d, a, blks[i + 0] | 0, 20, -373897302);
            a = gg(a, b, c, d, blks[i + 5] | 0, 5, -701558691);
            d = gg(d, a, b, c, blks[i + 10] | 0, 9, 38016083);
            c = gg(c, d, a, b, blks[i + 15] | 0, 14, -660478335);
            b = gg(b, c, d, a, blks[i + 4] | 0, 20, -405537848);
            a = gg(a, b, c, d, blks[i + 9] | 0, 5, 568446438);
            d = gg(d, a, b, c, blks[i + 14] | 0, 9, -1019803690);
            c = gg(c, d, a, b, blks[i + 3] | 0, 14, -187363961);
            b = gg(b, c, d, a, blks[i + 8] | 0, 20, 1163531501);
            a = gg(a, b, c, d, blks[i + 13] | 0, 5, -1444681467);
            d = gg(d, a, b, c, blks[i + 2] | 0, 9, -51403784);
            c = gg(c, d, a, b, blks[i + 7] | 0, 14, 1735328473);
            b = gg(b, c, d, a, blks[i + 12] | 0, 20, -1926607734);
            a = hh(a, b, c, d, blks[i + 5] | 0, 4, -378558);
            d = hh(d, a, b, c, blks[i + 8] | 0, 11, -2022574463);
            c = hh(c, d, a, b, blks[i + 11] | 0, 16, 1839030562);
            b = hh(b, c, d, a, blks[i + 14] | 0, 23, -35309556);
            a = hh(a, b, c, d, blks[i + 1] | 0, 4, -1530992060);
            d = hh(d, a, b, c, blks[i + 4] | 0, 11, 1272893353);
            c = hh(c, d, a, b, blks[i + 7] | 0, 16, -155497632);
            b = hh(b, c, d, a, blks[i + 10] | 0, 23, -1094730640);
            a = hh(a, b, c, d, blks[i + 13] | 0, 4, 681279174);
            d = hh(d, a, b, c, blks[i + 0] | 0, 11, -358537222);
            c = hh(c, d, a, b, blks[i + 3] | 0, 16, -722521979);
            b = hh(b, c, d, a, blks[i + 6] | 0, 23, 76029189);
            a = hh(a, b, c, d, blks[i + 9] | 0, 4, -640364487);
            d = hh(d, a, b, c, blks[i + 12] | 0, 11, -421815835);
            c = hh(c, d, a, b, blks[i + 15] | 0, 16, 530742520);
            b = hh(b, c, d, a, blks[i + 2] | 0, 23, -995338651);
            a = ii(a, b, c, d, blks[i + 0] | 0, 6, -198630844);
            d = ii(d, a, b, c, blks[i + 7] | 0, 10, 1126891415);
            c = ii(c, d, a, b, blks[i + 14] | 0, 15, -1416354905);
            b = ii(b, c, d, a, blks[i + 5] | 0, 21, -57434055);
            a = ii(a, b, c, d, blks[i + 12] | 0, 6, 1700485571);
            d = ii(d, a, b, c, blks[i + 3] | 0, 10, -1894986606);
            c = ii(c, d, a, b, blks[i + 10] | 0, 15, -1051523);
            b = ii(b, c, d, a, blks[i + 1] | 0, 21, -2054922799);
            a = ii(a, b, c, d, blks[i + 8] | 0, 6, 1873313359);
            d = ii(d, a, b, c, blks[i + 15] | 0, 10, -30611744);
            c = ii(c, d, a, b, blks[i + 6] | 0, 15, -1560198380);
            b = ii(b, c, d, a, blks[i + 13] | 0, 21, 1309151649);
            a = ii(a, b, c, d, blks[i + 4] | 0, 6, -145523070);
            d = ii(d, a, b, c, blks[i + 11] | 0, 10, -1120210379);
            c = ii(c, d, a, b, blks[i + 2] | 0, 15, 718787259);
            b = ii(b, c, d, a, blks[i + 9] | 0, 21, -343485551);
            a = ad(a, oa);
            b = ad(b, ob);
            c = ad(c, oc);
            d = ad(d, od);
        }
        const x = [ a, b, c, d ];
        let hex = "";
        for (let i = 0; i < 16; i++) hex += (x[i >> 2] >> i % 4 * 8 & 255).toString(16).padStart(2, "0");
        return hex;
    }
    function base64ToUint8Array(base64) {
        const data = window.atob(base64);
        const buffer = new Uint8Array(data.length);
        for (let i = 0; i < data.length; ++i) buffer[i] = data.charCodeAt(i);
        return buffer;
    }
    let TABLE = null;
    function getTable() {
        if (TABLE) return TABLE;
        try {
            TABLE = JSON.parse(GM_getResourceText("TableTH"));
        } catch (e) {
            TABLE = {};
        }
        return TABLE;
    }
    function buildMap(base64) {
        const F = parseFont(base64ToUint8Array(base64));
        if (!F) return null;
        const table = getTable();
        const map = {};
        for (const codeStr in F.map) {
            if (!F.map.hasOwnProperty(codeStr)) continue;
            const code = +codeStr;
            const hash = md5(JSON.stringify(glyphToPath(F, F.map[code]))).slice(24);
            const real = table[hash];
            if (real) map[code] = String.fromCharCode(real);
        }
        return map;
    }
    function cxai_fontDecryptEnabled() {
        try {
            return typeof cxaiPrivateBridge.fontEnabled === 'function' && cxaiPrivateBridge.fontEnabled();
        } catch (_) { return false; }
    }
    function replaceText(root, map) {
        if (!cxai_fontDecryptEnabled()) return;
        const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, null, false);
        const nodes = [];
        let n;
        while (n = walker.nextNode()) nodes.push(n);
        for (let i = 0; i < nodes.length; i++) {
            const t = nodes[i];
            let out = "", changed = false;
            const s = t.nodeValue;
            for (let j = 0; j < s.length; j++) {
                const code = s.charCodeAt(j);
                if (map[code] !== undefined) {
                    out += map[code];
                    changed = true;
                } else out += s[j];
            }
            if (changed) t.nodeValue = out;
        }
    }
    function decryptAll(map) {
        if (!cxai_fontDecryptEnabled()) return;
        const els = document.querySelectorAll(".font-cxsecret");
        for (let i = 0; i < els.length; i++) {
            replaceText(els[i], map);
            els[i].classList.remove("font-cxsecret");
        }
    }
    function fixChaoxingFont() {
        if (!cxai_fontDecryptEnabled()) return;
        const styles = document.querySelectorAll("style");
        let map = null;
        for (let i = 0; i < styles.length; i++) {
            if (styles[i].textContent.indexOf("font-cxsecret") === -1) continue;
            const m = styles[i].textContent.match(/base64,([\w\W]+?)'/);
            if (!m) continue;
            const sub = buildMap(m[1]);
            if (sub) map = Object.assign(map || {}, sub);
        }
        if (!map || !Object.keys(map).length) return;
        decryptAll(map);
        const obs = new MutationObserver(function() {
            decryptAll(map);
        });
        obs.observe(document.body, {
            childList: true,
            subtree: true
        });
    }
    function fixYuketang() {
        const intv = setInterval(function() {
            try {
                const examEl = top.document.querySelector(".exam");
                if (!examEl || !examEl.__vue__) { return; }
                examEl.__vue__.handleHangUpTip = function() {};
                const querySelector = top.document.querySelector;
                top.document.querySelector = function() {
                    if (arguments[0] === "#hc-search-host") return null;
                    return querySelector.apply(this, arguments);
                };
                clearInterval(intv);
            } catch (e) { /* 不存在就不管 */ }
        }, 100);
    }
    function startFontFix() {
        if (config.remove_limit) {
            try {
                fixYuketang();
            } catch (e) { console.warn("[AI智脑Pro] 异常:", e && e.message || '未知'); }
        }
        setTimeout(function() {
            try {
                fixChaoxingFont();
            } catch (e) { console.warn("[AI智脑Pro] 异常:", e && e.message || '未知'); }
        }, 1e3);
    }
    initApp();
    initSelection(search);
    initCutSearch(search);
    // ===== 主题同步：读取主脚本的主题设置并监听变化 =====
    (function syncTheme() {
        function applyDarkMode(isDark) {
            try {
                var host = document.getElementById(HOST_ID);
                if (!host) {
                    try { host = top.document.getElementById(HOST_ID); } catch(_) { host = null; }
                }
                if (!host) return;
                var shadow = host._shadow || host.shadowRoot;
                if (!shadow) return;
                var wrap = shadow.querySelector('.panel');
                if (wrap) wrap.classList.toggle('dark', isDark);
            } catch (e) {}
        }
        function getResolvedTheme() {
            try {
                var t = localStorage.getItem('cxaiSetting.theme') || 'auto';
                if (t === 'auto') return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
                return t;
            } catch (e) { return 'light'; }
        }
        // 监听主脚本主题变化事件（当前窗口 + top 窗口）
        function onThemeChange(e) {
            var theme = (e.detail && e.detail.theme) || 'auto';
            var resolved = theme;
            if (theme === 'auto') resolved = window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
            applyDarkMode(resolved === 'dark');
        }
        window.addEventListener('cxai-theme-change', onThemeChange);
        try { top.window.addEventListener('cxai-theme-change', onThemeChange); } catch (e) {}
        // 监听系统主题变化（auto模式）
        window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', function() {
            if ((localStorage.getItem('cxaiSetting.theme') || 'auto') === 'auto') {
                applyDarkMode(window.matchMedia('(prefers-color-scheme: dark)').matches);
            }
        });
    })();
    if (config.remove_limit) {
        removeLimit();
    }
    startFontFix();
    GM_registerMenuCommand("AI 智脑·搜题", openManual);
    GM_registerMenuCommand("AI 智脑·设置", openSettings);
})(); } catch(e) { console.warn('[AI智脑Pro] 搜题模块异常已捕获:', e.message); }
})();
