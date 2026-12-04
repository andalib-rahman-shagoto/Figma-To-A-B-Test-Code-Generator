const utilityTemplates = {
  map: `
function map(array, callback) {
  if (!array || typeof callback !== "function") return [];

  var result = [];

  Array.prototype.forEach.call(array, function (item, index) {
    result.push(callback(item, index, array));
  });

  return result;
}
`,

  filter: `
function filter(array, callback) {
  if (!array || typeof callback !== "function") return [];

  var result = [];

  Array.prototype.forEach.call(array, function (item, index) {
    if (callback(item, index, array)) {
      result.push(item);
    }
  });

  return result;
}
`,

  reduce: `
function reduce(array, callback, initialValue) {
  if (!array || typeof callback !== "function") return initialValue;

  var accumulator = initialValue;

  Array.prototype.forEach.call(array, function (item, index) {
    accumulator = callback(accumulator, item, index, array);
  });

  return accumulator;
}
`,

  debounce: `
function debounce(callback, delay) {
  var timer;

  return function () {
    var args = arguments;
    var context = this;

    clearTimeout(timer);

    timer = setTimeout(function () {
      callback.apply(context, args);
    }, delay || 150);
  };
}
`,

  waitForElement: `
function waitForElement(selector, trigger, delayInterval, delayTimeout) {
  delayInterval = delayInterval || 50;
  delayTimeout = delayTimeout || 15000;

  var interval = setInterval(function () {
    if (
      document &&
      document.querySelector(selector) &&
      document.querySelectorAll(selector).length > 0
    ) {
      clearInterval(interval);
      trigger();
    }
  }, delayInterval);

  setTimeout(function () {
    clearInterval(interval);
  }, delayTimeout);
}
`,

  addClass: `
function addClass(selector, className) {
  var element = typeof selector === "string" ? document.querySelector(selector) : selector;

  if (!element) return;

  if (element.classList) {
    element.classList.add(className);
  } else if (!element.className.match(new RegExp("\\\\b" + className + "\\\\b"))) {
    element.className += " " + className;
  }
}
`,

  removeClass: `
function removeClass(selector, className) {
  var element = typeof selector === "string" ? document.querySelector(selector) : selector;

  if (!element) return;

  if (element.classList) {
    element.classList.remove(className);
  } else {
    element.className = element.className.replace(
      new RegExp("\\\\b" + className + "\\\\b", "g"),
      ""
    );
  }
}
`,

  closestParentElement: `
function closestParentElement(parentSelector, childSelector) {
  var childElement = typeof childSelector === "string"
    ? document.querySelector(childSelector)
    : childSelector;

  if (!childElement) return null;

  return childElement.closest(parentSelector);
}
`,

  insertBefore: `
function insertBefore(selector, html) {
  var element = typeof selector === "string" ? document.querySelector(selector) : selector;

  if (!element) return;

  if (typeof html === "string") {
    element.insertAdjacentHTML("beforebegin", html);
  } else if (html && html.nodeType === 1) {
    element.insertAdjacentElement("beforebegin", html);
  }
}
`,

  insertAfter: `
function insertAfter(selector, html) {
  var element = typeof selector === "string" ? document.querySelector(selector) : selector;

  if (!element) return;

  if (typeof html === "string") {
    element.insertAdjacentHTML("afterend", html);
  } else if (html && html.nodeType === 1) {
    element.insertAdjacentElement("afterend", html);
  }
}
`,

  append: `
function append(selector, html) {
  var element = typeof selector === "string" ? document.querySelector(selector) : selector;

  if (!element) return;

  if (typeof html === "string") {
    element.insertAdjacentHTML("beforeend", html);
  } else if (html && html.nodeType === 1) {
    element.appendChild(html);
  }
}
`,

  prepend: `
function prepend(selector, html) {
  var element = typeof selector === "string" ? document.querySelector(selector) : selector;

  if (!element) return;

  if (typeof html === "string") {
    element.insertAdjacentHTML("afterbegin", html);
  } else if (html && html.nodeType === 1) {
    element.insertAdjacentElement("afterbegin", html);
  }
}
`,

  setInnerHTML: `
function setInnerHTML(selector, html) {
  var element = typeof selector === "string" ? document.querySelector(selector) : selector;

  if (!element) return;

  element.innerHTML = html;
}
`,

  safeInsertHTML: `
function safeInsertHTML(selector, position, html) {
  var element = typeof selector === "string" ? document.querySelector(selector) : selector;

  if (!element || !html) return;

  element.insertAdjacentHTML(position || "beforeend", html);
}
`,

  live: `
function live(selector, event, callback, context) {
  if (typeof callback !== "function") return;

  context = context || document;

  context.addEventListener(event, function (e) {
    var el = e.target.closest(selector);

    if (el && context.contains(el)) {
      callback.call(el, e, el);
    }
  });
}
`,

  resize: `
function resize(handler, wait, options) {
  if (typeof handler !== "function") return;

  wait = wait || 150;
  options = options || { passive: true };

  var wrapped = debounce(function (event) {
    handler(event);
  }, wait);

  window.addEventListener("resize", wrapped, options);
}
`,

  onScroll: `
function onScroll(target, callback, wait, options) {
  if (typeof callback !== "function") return;

  var element = target;

  if (typeof target === "string") {
    element = document.querySelector(target);

    if (!element) return;
  } else if (target === document) {
    element = window;
  }

  if (!(element === window || (element && element.addEventListener))) return;

  wait = wait || 100;
  options = options || { passive: true };

  var wrapped = debounce(function (event) {
    callback(event, element);
  }, wait);

  element.addEventListener("scroll", wrapped, options);
}
`,

  observeSelector: `
function observeSelector(selector, callback, options) {
  options = options || {};

  if (typeof callback !== "function") return function () {};

  var targetDocument = options.document || window.document;
  var processed = [];
  var observer;
  var isDone = false;

  function hasProcessed(element) {
    return processed.indexOf(element) > -1;
  }

  function markProcessed(element) {
    processed.push(element);
  }

  function done() {
    if (observer) {
      observer.disconnect();
    }

    isDone = true;
  }

  function processElement(element) {
    if (!hasProcessed(element)) {
      markProcessed(element);
      callback(element);

      if (options.once) {
        done();
        return true;
      }
    }

    return false;
  }

  function lookForSelector() {
    var parent = targetDocument.documentElement;

    if (!parent) return;

    if (parent.matches && parent.matches(selector)) {
      processElement(parent);
    }

    var elements = parent.querySelectorAll(selector);

    Array.prototype.forEach.call(elements, function (element) {
      processElement(element);
    });
  }

  var debouncedLookForSelector = debounce(function () {
    lookForSelector();
  }, options.debounce || 100);

  lookForSelector();

  if (!isDone) {
    observer = new MutationObserver(function () {
      debouncedLookForSelector();
    });

    observer.observe(targetDocument, {
      attributes: false,
      childList: true,
      subtree: true
    });
  }

  return done;
}
`,

  checkNuxtHydrated: `
function checkNuxtHydrated(callback) {
  var timeout = 15000;
  var interval = 100;
  var isCleared = false;

  var intervalId = setInterval(function () {
    if (isCleared) return;

    try {
      var nuxtApp = window.useNuxtApp && window.useNuxtApp();

      if (nuxtApp && nuxtApp.isHydrating === false) {
        isCleared = true;
        clearInterval(intervalId);
        callback(true);
        return;
      }
    } catch (error) {}
  }, interval);

  setTimeout(function () {
    if (!isCleared) {
      isCleared = true;
      clearInterval(intervalId);
      callback(false);
    }
  }, timeout);
}
`,

  waitforMarketo: `
function waitforMarketo(trigger) {
  var interval = setInterval(function () {
    if (window.MktoForms2) {
      clearInterval(interval);
      trigger();
    }
  }, 50);

  setTimeout(function () {
    clearInterval(interval);
  }, 10000);
}
`,

  loadMarketoForm: `
function loadMarketoForm(baseUrl, munchkinId, formId, callback) {
  if (window.MktoForms2) {
    MktoForms2.loadForm(baseUrl, munchkinId, formId, function (form) {
      if (typeof callback === "function") {
        callback(form);
      }
    });
  } else {
    console.error("Marketo Forms2 library not found.");
  }
}
`,

  onMarketoReady: `
function onMarketoReady(callback) {
  if (!window.MktoForms2) return;

  MktoForms2.whenReady(function (form) {
    if (typeof callback === "function") {
      callback(form);
    }
  });
}
`,

  handleMarketoSuccess: `
function handleMarketoSuccess(baseUrl, munchkinId, formId, successCallback) {
  MktoForms2.loadForm(baseUrl, munchkinId, formId, function (form) {
    form.onSuccess(function (values, followUpUrl) {
      if (typeof successCallback === "function") {
        return successCallback(values, followUpUrl);
      }

      return true;
    });
  });
}
`,

  handleMarketoSubmit: `
function handleMarketoSubmit(baseUrl, munchkinId, formId, submitCallback) {
  MktoForms2.loadForm(baseUrl, munchkinId, formId, function (form) {
    form.onSubmit(function () {
      if (typeof submitCallback === "function") {
        submitCallback(form);
      }
    });
  });
}
`,

  fetchDetect: `
function fetchDetect(dynamicKey, searchString, callback) {
  if (window[dynamicKey]) return;

  var performanceObserver = new PerformanceObserver(function (list) {
    var entries = list.getEntries();

    entries.forEach(function (entry) {
      if (
        entry.entryType === "resource" &&
        entry.initiatorType === "fetch" &&
        entry.name.indexOf(searchString) > -1
      ) {
        window[dynamicKey] = true;
        callback(entry);
      }
    });
  });

  performanceObserver.observe({
    entryTypes: ["resource"]
  });
}
`,

  xhrDetect: `
function xhrDetect(searchString, callback) {
  var originalSend = XMLHttpRequest.prototype.send;

  XMLHttpRequest.prototype.send = function () {
    var xhr = this;

    xhr.addEventListener("load", function () {
      if (xhr.responseURL && xhr.responseURL.indexOf(searchString) > -1) {
        callback(xhr);
      }
    });

    return originalSend.apply(this, arguments);
  };
}
`,

  ajax: `
function ajax(options) {
  options = options || {};

  var url = options.url;

  if (!url) {
    console.error("Missing URL in ajax");
    return Promise.reject(new Error("Missing URL"));
  }

  var method = (options.method || "GET").toUpperCase();
  var headers = options.headers || {};

  var requestOptions = {
    method: method,
    headers: headers,
    body: method === "GET" ? null : JSON.stringify(options.data)
  };

  if (method === "GET" && options.data) {
    url += "?" + new URLSearchParams(options.data).toString();
  }

  return fetch(url, requestOptions).then(function (response) {
    if (!response.ok) {
      throw new Error("Network response was not ok " + response.statusText);
    }

    return response.json();
  });
}
`,

  fetchHtmlAsDoc: `
function fetchHtmlAsDoc(url) {
  return fetch(url)
    .then(function (response) {
      if (!response.ok) {
        throw new Error("Network response was not ok " + response.statusText);
      }

      return response.text();
    })
    .then(function (htmlString) {
      var parser = new DOMParser();

      return parser.parseFromString(htmlString, "text/html");
    });
}
`,

  dataLayerListener: `
function dataLayerListener(callback) {
  window.dataLayer = window.dataLayer || [];

  var originalPush = window.dataLayer.push;

  window.dataLayer.push = function () {
    var result = originalPush.apply(window.dataLayer, arguments);

    Array.prototype.forEach.call(arguments, function (message) {
      if (typeof callback === "function") {
        callback(window.dataLayer, message);
      }
    });

    return result;
  };
}
`,

  initHistoryChangeListener: `
function initHistoryChangeListener(callback) {
  if (window.__bmHistoryChangeListenerAdded) return;

  window.__bmHistoryChangeListenerAdded = true;

  window.addEventListener("locationchange", function () {
    if (typeof callback === "function") {
      callback();
    }
  });

  history.pushState = (function (originalPushState) {
    return function pushState() {
      var result = originalPushState.apply(this, arguments);

      window.dispatchEvent(new Event("pushstate"));
      window.dispatchEvent(new Event("locationchange"));

      return result;
    };
  })(history.pushState);

  history.replaceState = (function (originalReplaceState) {
    return function replaceState() {
      var result = originalReplaceState.apply(this, arguments);

      window.dispatchEvent(new Event("replacestate"));
      window.dispatchEvent(new Event("locationchange"));

      return result;
    };
  })(history.replaceState);

  window.addEventListener("popstate", function () {
    window.dispatchEvent(new Event("locationchange"));
  });
}
`,

  smoothScroll: `
function smoothScroll(target) {
  var element = target;

  if (typeof target === "string") {
    element = document.querySelector(target);

    if (!element) {
      console.error("smoothScroll: Element not found for selector " + target);
      return;
    }
  }

  var scrollTop = element.getBoundingClientRect().top + window.pageYOffset;

  window.scrollTo({
    top: scrollTop,
    behavior: "smooth"
  });
}
`,

  setBmCookie: `
function setBmCookie(name, value) {
  document.cookie = name + "=" + value + "; path=/";
}
`,

  getCookie: `
function getCookie(name) {
  var cookieName = name + "=";
  var cookies = document.cookie.split(";");

  for (var i = 0; i < cookies.length; i++) {
    var cookie = cookies[i];

    while (cookie.charAt(0) === " ") {
      cookie = cookie.substring(1);
    }

    if (cookie.indexOf(cookieName) !== -1) {
      return cookie.substring(cookieName.length, cookie.length);
    }
  }

  return "";
}
`,

  onVisible: `
function onVisible(selector, callback, options) {
  options = options || {};

  var element = document.querySelector(selector);

  if (!element || typeof callback !== "function") return;

  var observer = new IntersectionObserver(function (entries, observerInstance) {
    entries.forEach(function (entry) {
      if (entry.isIntersecting) {
        callback(entry, element);
        observerInstance.disconnect();
      }
    });
  }, {
    threshold: options.threshold || 0.1
  });

  observer.observe(element);
}
`
};

const utilityDependencies = {
  resize: ["debounce"],
  onScroll: ["debounce"],
  observeSelector: ["debounce"]
};

const utilityDescriptions = {
  map: "Transforms Arrays or NodeLists.",
  filter: "Filters Arrays or NodeLists.",
  reduce: "Reduces Arrays or NodeLists.",
  debounce: "Delays repeated function calls.",
  waitForElement: "Waits until a selector exists.",
  addClass: "Adds a class to a selector or element.",
  removeClass: "Removes a class from a selector or element.",
  closestParentElement: "Finds closest matching parent.",
  insertBefore: "Inserts HTML before a target.",
  insertAfter: "Inserts HTML after a target.",
  append: "Appends HTML inside a target.",
  prepend: "Prepends HTML inside a target.",
  setInnerHTML: "Replaces innerHTML.",
  safeInsertHTML: "Generic insertAdjacentHTML helper.",
  live: "Event delegation for dynamic elements.",
  resize: "Debounced window resize listener.",
  onScroll: "Debounced scroll listener.",
  observeSelector: "MutationObserver-based selector watcher.",
  checkNuxtHydrated: "Waits for Nuxt hydration.",
  waitforMarketo: "Waits for Marketo Forms2.",
  loadMarketoForm: "Loads a Marketo form.",
  onMarketoReady: "Runs callback when Marketo form is ready.",
  handleMarketoSuccess: "Handles Marketo form success.",
  handleMarketoSubmit: "Handles Marketo form submit.",
  fetchDetect: "Detects fetch resource calls.",
  xhrDetect: "Detects XHR calls.",
  ajax: "Simple fetch wrapper.",
  fetchHtmlAsDoc: "Fetches HTML and parses it as a document.",
  dataLayerListener: "Listens to dataLayer pushes.",
  initHistoryChangeListener: "Detects SPA URL changes.",
  smoothScroll: "Smooth scrolls to an element.",
  setBmCookie: "Sets a cookie.",
  getCookie: "Gets a cookie.",
  onVisible: "Runs callback when selector becomes visible."
};

function resolveUtilities(requiredUtilities) {
  var resolved = [];
  var seen = {};

  function addUtility(utilityName) {
    if (!utilityName || seen[utilityName]) return;

    var dependencies = utilityDependencies[utilityName] || [];

    dependencies.forEach(function (dependencyName) {
      addUtility(dependencyName);
    });

    if (utilityTemplates[utilityName]) {
      seen[utilityName] = true;
      resolved.push(utilityName);
    }
  }

  (requiredUtilities || []).forEach(function (utilityName) {
    addUtility(utilityName);
  });

  return resolved;
}

function getUtilityCode(requiredUtilities) {
  var utilities = resolveUtilities(requiredUtilities);

  return utilities
    .map(function (utilityName) {
      return utilityTemplates[utilityName];
    })
    .join("\\n");
}

function getAvailableUtilitiesForPrompt() {
  return Object.keys(utilityTemplates)
    .map(function (utilityName) {
      return "- " + utilityName + ": " + utilityDescriptions[utilityName];
    })
    .join("\\n");
}

function hasUtility(utilityName) {
  return Boolean(utilityTemplates[utilityName]);
}

module.exports = {
  utilityTemplates,
  utilityDescriptions,
  utilityDependencies,
  resolveUtilities,
  getUtilityCode,
  getAvailableUtilitiesForPrompt,
  hasUtility
};