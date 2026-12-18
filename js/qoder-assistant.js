/* MaruyaBot — live AI guide widget for MaruyaAi Studio */
(function () {
  'use strict';

  var IDEAS = [
    'A lone lighthouse keeper watches a storm swallow the horizon while the lamp still turns',
    'A detective finds a hidden letter in a rain-soaked alley at midnight',
    'A courier rides a young dragon across a storm-lit mountain pass at dawn',
    'A street-food vendor works a sizzling grill in a busy night market',
    'An astronaut watches a second sunrise from a quiet lunar ridge',
    'A violinist plays on an empty subway platform as the last train leaves'
  ];

  var API_URL = 'api/chat.php';
  var els = {};
  var ideaCursor = 0;
  var conversation = [];
  var pending = false;

  function init() {
    if (document.querySelector('.qa-root')) return;

    var root = document.createElement('div');
    root.className = 'qa-root';

    var panel = document.createElement('section');
    panel.className = 'qa-panel';
    panel.id = 'qoder-assistant-panel';
    panel.setAttribute('role', 'dialog');
    panel.setAttribute('aria-modal', 'false');
    panel.setAttribute('aria-labelledby', 'qa-title');
    panel.hidden = true;

    // Header
    var head = document.createElement('header');
    head.className = 'qa-head';

    var mark = document.createElement('div');
    mark.className = 'qa-head-mark';
    mark.setAttribute('aria-hidden', 'true');
    mark.textContent = 'M';

    var headText = document.createElement('div');
    headText.className = 'qa-head-text';

    var title = document.createElement('span');
    title.className = 'qa-head-title';
    title.id = 'qa-title';
    title.textContent = 'MaruyaBot';

    var sub = document.createElement('span');
    sub.className = 'qa-head-sub';
    sub.textContent = 'Live AI assistant';

    headText.appendChild(title);
    headText.appendChild(sub);

    var closeBtn = document.createElement('button');
    closeBtn.type = 'button';
    closeBtn.className = 'qa-close';
    closeBtn.setAttribute('aria-label', 'Close MaruyaBot');
    closeBtn.textContent = '\u00d7';

    head.appendChild(mark);
    head.appendChild(headText);
    head.appendChild(closeBtn);

    // Log
    var log = document.createElement('div');
    log.className = 'qa-log';
    log.id = 'qoder-assistant-log';
    log.setAttribute('role', 'log');
    log.setAttribute('aria-live', 'polite');
    log.setAttribute('aria-label', 'Conversation with MaruyaBot');

    // Quick chips
    var chips = document.createElement('div');
    chips.className = 'qa-chips';
    [
      ['How it works', 'how does this work?'],
      ['Suggest an idea', 'suggest an idea'],
      ['Explain styles', 'explain styles'],
      ['Improve my idea', 'improve my idea']
    ].forEach(function (item) {
      var chip = document.createElement('button');
      chip.type = 'button';
      chip.className = 'qa-chip';
      chip.textContent = item[0];
      chip.addEventListener('click', function () {
        handleUserMessage(item[1]);
      });
      chips.appendChild(chip);
    });

    // Form
    var form = document.createElement('form');
    form.className = 'qa-form';

    var input = document.createElement('input');
    input.type = 'text';
    input.className = 'qa-input';
    input.id = 'qoder-assistant-input';
    input.setAttribute('maxlength', '400');
    input.setAttribute('autocomplete', 'off');
    input.setAttribute('aria-label', 'Ask MaruyaBot');
    input.placeholder = 'Ask about prompts, styles, shots\u2026';

    var send = document.createElement('button');
    send.type = 'submit';
    send.className = 'qa-send';
    send.textContent = 'Send';

    form.appendChild(input);
    form.appendChild(send);

    var disclaimer = document.createElement('div');
    disclaimer.className = 'qa-disclaimer';
    disclaimer.textContent = 'Live AI replies \u2014 may be imperfect. Plans still generate in your browser.';

    panel.appendChild(head);
    panel.appendChild(log);
    panel.appendChild(chips);
    panel.appendChild(form);
    panel.appendChild(disclaimer);

    // Launcher
    var launcher = document.createElement('button');
    launcher.type = 'button';
    launcher.className = 'qa-launcher';
    launcher.setAttribute('aria-controls', 'qoder-assistant-panel');
    launcher.setAttribute('aria-expanded', 'false');

    var launcherIcon = document.createElement('span');
    launcherIcon.className = 'qa-launcher-icon';
    launcherIcon.setAttribute('aria-hidden', 'true');
    launcherIcon.textContent = 'M';

    var launcherLabel = document.createElement('span');
    launcherLabel.className = 'qa-launcher-label';
    launcherLabel.textContent = 'MaruyaBot';

    launcher.appendChild(launcherIcon);
    launcher.appendChild(launcherLabel);

    root.appendChild(panel);
    root.appendChild(launcher);
    document.body.appendChild(root);

    els.panel = panel;
    els.launcher = launcher;
    els.closeBtn = closeBtn;
    els.log = log;
    els.form = form;
    els.input = input;
    els.send = send;
    els.chips = chips;

    launcher.addEventListener('click', function () {
      setOpen(panel.hidden);
    });

    closeBtn.addEventListener('click', function () {
      setOpen(false);
    });

    form.addEventListener('submit', function (ev) {
      ev.preventDefault();
      var text = input.value.trim();
      if (!text || pending) return;
      input.value = '';
      handleUserMessage(text);
    });

    document.addEventListener('keydown', function (ev) {
      if (ev.key === 'Escape' && !els.panel.hidden) {
        setOpen(false);
        els.launcher.focus();
      }
    });

    addBotMessage(
      'Hi, I\u2019m MaruyaBot, the live assistant for MaruyaAi Studio.\nAsk me for scene ideas, prompt tips, or help with styles, shots and audio \u2014 or tap a suggestion below.',
      [{ label: 'What can you do?', onClick: function () { handleUserMessage('help'); } }]
    );
  }

  function setOpen(open) {
    els.panel.hidden = !open;
    els.launcher.setAttribute('aria-expanded', open ? 'true' : 'false');
    if (open) {
      els.log.scrollTop = els.log.scrollHeight;
      els.input.focus();
    }
  }

  function addUserMessage(text) {
    var msg = document.createElement('div');
    msg.className = 'qa-msg qa-msg-user';
    msg.textContent = text;
    els.log.appendChild(msg);
    scrollLog();
  }

  function addBotMessage(text, actions) {
    var msg = document.createElement('div');
    msg.className = 'qa-msg qa-msg-bot';
    msg.textContent = text;

    if (actions && actions.length) {
      var wrap = document.createElement('div');
      wrap.className = 'qa-actions';
      actions.forEach(function (action) {
        var btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'qa-action-btn';
        btn.textContent = action.label;
        btn.addEventListener('click', action.onClick);
        wrap.appendChild(btn);
      });
      msg.appendChild(wrap);
    }

    els.log.appendChild(msg);
    scrollLog();
  }

  function scrollLog() {
    els.log.scrollTop = els.log.scrollHeight;
  }

  function handleUserMessage(raw) {
    var text = String(raw || '').trim();
    if (!text || pending) return;
    addUserMessage(text);

    var lower = text.toLowerCase();
    var history = conversation.slice(-10);
    conversation.push({ role: 'user', content: text });

    setBusy(true);
    var typing = addTyping();

    fetch(API_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ message: text, history: history })
    })
      .then(function (res) {
        if (!res.ok) throw new Error('Request failed');
        return res.json();
      })
      .then(function (data) {
        var reply = data && typeof data.reply === 'string' ? data.reply.trim() : '';
        if (!reply) throw new Error('Empty reply');
        removeTyping(typing);
        conversation.push({ role: 'assistant', content: reply });
        addBotMessage(reply, quotedIdeaActions(reply));
      })
      .catch(function () {
        removeTyping(typing);
        var local = buildReply(lower, text);
        conversation.push({ role: 'assistant', content: local.text });
        addBotMessage(local.text, local.actions);
      })
      .then(function () {
        setBusy(false);
      });
  }

  function setBusy(busy) {
    pending = busy;
    if (els.send) {
      els.send.disabled = busy;
      els.send.textContent = busy ? '\u2026' : 'Send';
    }
    if (els.input) els.input.disabled = busy;
    if (els.chips) {
      Array.prototype.forEach.call(els.chips.querySelectorAll('.qa-chip'), function (chip) {
        chip.disabled = busy;
      });
    }
  }

  function addTyping() {
    var msg = document.createElement('div');
    msg.className = 'qa-msg qa-msg-bot qa-typing';
    msg.textContent = 'MaruyaBot is thinking';
    var dots = document.createElement('span');
    dots.className = 'qa-typing-dots';
    dots.setAttribute('aria-hidden', 'true');
    dots.textContent = '\u2026';
    msg.appendChild(dots);
    els.log.appendChild(msg);
    scrollLog();
    return msg;
  }

  function removeTyping(node) {
    if (node && node.parentNode) node.parentNode.removeChild(node);
  }

  function quotedIdeaActions(reply) {
    var match = reply.match(/[\u201c"]([^\u201c\u201d"]{18,320})[\u201d"]/);
    if (!match) return null;
    var idea = match[1].replace(/\s+/g, ' ').trim();
    if (!idea || /^(how|what|why|when|where|can|could|should|do|does|is|are|use|try|ask|tap|open|click|pick|copy|generate|remember|note|for example)\b/i.test(idea)) {
      return null;
    }
    return [{
      label: 'Use this idea',
      onClick: function () {
        applyIdea(idea, true);
        addBotMessage('Idea loaded and shot plan regenerated. Scroll the studio to review the scenes.');
      }
    }];
  }

  function buildReply(lower, original) {
    if (/^(hi|hello|hey|yo|good (morning|afternoon|evening))\b/.test(lower)) {
      return { text: 'Hello! Ready to plan your next scene. Tell me your idea, or ask me to suggest one.' };
    }

    if (/who are you|your name|what are you/.test(lower)) {
      return { text: 'I\u2019m MaruyaBot \u2014 the assistant built into MaruyaAi Studio. I explain the controls and help you sharpen ideas, right in this page.' };
    }

    if (/thank|thanks|cheers/.test(lower)) {
      return { text: 'Anytime. Generate a plan and copy the shots straight into your video model.' };
    }

    if (/\bhelp\b|what can you do|how (does|do) (this|it) work|how to (use|start)|guide|tutorial/.test(lower)) {
      return {
        text: 'Here\u2019s the flow:\n1. Describe one scene in the idea box.\n2. Pick a style preset, aspect ratio, duration and shot count.\n3. Hit \u201cGenerate shot plan\u201d.\n4. Copy a single shot or the whole plan.\n\nI can also suggest ideas, explain styles, or improve your current idea \u2014 just ask.'
      };
    }

    if (/suggest|idea|inspire|example|prompt me|what should i (make|film)/.test(lower) && !/improve|enhance|rewrite/.test(lower)) {
      var idea = IDEAS[ideaCursor % IDEAS.length];
      ideaCursor += 1;
      return {
        text: 'Try this scene:\n\u201c' + idea + '\u201d',
        actions: [
          {
            label: 'Use this idea',
            onClick: function () {
              applyIdea(idea, true);
              addBotMessage('Idea loaded and shot plan regenerated. Scroll the studio to review the scenes.');
            }
          }
        ]
      };
    }

    if (/style|preset|cinematic|noir|sci-?fi|fantasy|anime|documentary/.test(lower)) {
      return { text: describeStyles() };
    }

    if (/aspect|16:9|9:16|1:1|vertical|horizontal|ratio/.test(lower)) {
      return {
        text: 'Aspect ratio:\n\u2022 16:9 \u2014 widescreen, best for YouTube and trailers.\n\u2022 9:16 \u2014 vertical, best for Reels, Shorts and TikTok.\n\u2022 1:1 \u2014 square, good for social feeds.\n\nPick one before generating; it\u2019s written into every visual prompt.'
      };
    }

    if (/duration|second|length|shot count|how many shots/.test(lower)) {
      return {
        text: 'Duration sets the total length; shot count sets how many slices it is split into. \u201cAuto\u201d matches the duration for you. Short scenes feel punchier with fewer, longer shots; montages work better with more, shorter shots.'
      };
    }

    if (/negative/.test(lower)) {
      return {
        text: 'A negative prompt lists what to avoid \u2014 like blur, watermarks, extra limbs or warped text. Paste it into the negative field of your AI video model to keep frames clean.'
      };
    }

    if (/copy|clipboard|export|paste/.test(lower)) {
      return {
        text: 'Use \u201cCopy shot\u201d on any scene to copy its visual, audio and negative prompt together, or \u201cCopy all\u201d to copy the entire plan as text.'
      };
    }

    if (/improve|enhance|rewrite|better|sharpen|refine/.test(lower)) {
      var current = getCurrentIdea();
      if (!current) {
        return { text: 'Add a short idea in the idea box first, then ask me again to improve it.' };
      }
      var improved = improveIdea(current);
      return {
        text: 'Here\u2019s a sharper version:\n\u201c' + improved + '\u201d',
        actions: [
          {
            label: 'Apply & generate',
            onClick: function () {
              applyIdea(improved, true);
              addBotMessage('Applied. Updated the shot plan with the sharper idea.');
            }
          }
        ]
      };
    }

    var genMatch = original.match(/^(?:generate|make|create|plan)\b(?:\s+(?:a\s+)?(?:plan|scene|shots?))?(?:\s+(?:for|about|of|from))?\s*[:\-]?\s*(.+)$/i);
    if (genMatch && genMatch[1] && genMatch[1].trim().length > 2) {
      var ideaText = genMatch[1].trim();
      applyIdea(ideaText, true);
      return { text: 'Done \u2014 loaded that idea and regenerated the shot plan.' };
    }

    return {
      text: 'I\u2019m MaruyaBot for MaruyaAi Studio. Try asking:\n\u2022 \u201cSuggest an idea\u201d\n\u2022 \u201cExplain styles\u201d\n\u2022 \u201cImprove my idea\u201d\n\u2022 \u201cHow does this work?\u201d',
      actions: [
        { label: 'Suggest an idea', onClick: function () { handleUserMessage('suggest an idea'); } },
        { label: 'How it works', onClick: function () { handleUserMessage('how does this work?'); } }
      ]
    };
  }

  function describeStyles() {
    var engine = window.MaruyaEngine;
    if (engine && engine.STYLES && engine.STYLES.length) {
      var lines = engine.STYLES.map(function (s) {
        return '\u2022 ' + s.label + ' \u2014 ' + s.blurb;
      });
      return 'Style presets:\n' + lines.join('\n') + '\n\nEach preset changes lighting, palette, lens, camera moves and audio prompts for the whole plan.';
    }
    return 'Style presets set lighting, palette, lens, camera movement and audio. Open the Style preset dropdown to compare them.';
  }

  function getCurrentIdea() {
    var ideaEl = document.getElementById('idea');
    return ideaEl ? ideaEl.value.trim() : '';
  }

  function improveIdea(text) {
    var trimmed = text.replace(/\s+/g, ' ').trim();
    var hasDetail = /lighting|mood|at (dawn|dusk|night|midnight|noon)|golden|neon|rain|fog|haze/i.test(trimmed);
    if (hasDetail) {
      trimmed = trimmed.replace(/[.!?]+$/, '');
      return trimmed + ' \u2014 emphasize a clear subject, one strong action, and steady atmospheric light';
    }
    trimmed = trimmed.replace(/[.!?]+$/, '');
    return trimmed + ' \u2014 with a clear subject, vivid setting, atmospheric lighting and one strong emotional beat';
  }

  function applyIdea(idea, generate) {
    var ideaEl = document.getElementById('idea');
    if (!ideaEl) return;
    ideaEl.value = idea;
    ideaEl.dispatchEvent(new Event('input', { bubbles: true }));
    if (generate) {
      var form = document.getElementById('plan-form');
      if (form) {
        form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
      }
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
