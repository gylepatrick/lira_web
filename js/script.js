// Navbar scroll effect
window.addEventListener("scroll", () => {
  const navbar = document.getElementById("navbar");
  navbar.classList.toggle("scrolled", window.scrollY > 100);
});

// Mobile menu toggle
const hamburger = document.getElementById("hamburger");
const navMenu = document.getElementById("nav-menu");

hamburger.addEventListener("click", () => {
  navMenu.classList.toggle("active");
});

document.querySelectorAll(".nav-menu a").forEach((link) => {
  link.addEventListener("click", () => {
    navMenu.classList.remove("active");
  });
});

// Smooth scrolling
document.querySelectorAll('a[href^="#"]').forEach((anchor) => {
  anchor.addEventListener("click", function (e) {
    e.preventDefault();
    const target = document.querySelector(this.getAttribute("href"));
    target?.scrollIntoView({ behavior: "smooth", block: "start" });
  });
});

// Read aloud
document.querySelectorAll(".read-aloud").forEach((button) => {
  button.addEventListener("click", () => {
    const text = button.dataset.text;
    speechSynthesis.speak(new SpeechSynthesisUtterance(text));
  });
});

// ===== THREE.JS SETUP =====
const canvas = document.getElementById("robot-canvas");
const loadingSpinner = document.getElementById("loadingSpinner");
const loadingText = document.getElementById("loadingText");
const uploadStatus = document.getElementById("uploadStatus");
const modelUpload = document.getElementById("modelUpload");

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(
  75,
  canvas.offsetWidth / canvas.offsetHeight,
  0.1,
  1000,
);

const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
renderer.setSize(canvas.offsetWidth, canvas.offsetHeight);
renderer.setClearColor(0x0a0e27, 0.5);
canvas.appendChild(renderer.domElement);

// Lights
scene.add(new THREE.AmbientLight(0xffffff, 0.5));

const dirLight = new THREE.DirectionalLight(0xffffff, 0.5);
dirLight.position.set(5, 10, 7.5);
scene.add(dirLight);

scene.add(new THREE.PointLight(0x00d4ff, 1, 100).position.set(10, 10, 10));
scene.add(new THREE.PointLight(0x0080ff, 0.8, 100).position.set(-10, -10, -10));

// Controls
const controls = new THREE.OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.autoRotate = true;
controls.autoRotateSpeed = 2;

camera.position.set(0, 2, 8);
camera.lookAt(0, 0, 0);

let robot = null;

// ===== LOAD DEFAULT MODEL =====
function loadDefaultModel() {
  const loader = new THREE.GLTFLoader();
  const path = "models/lirah_robot.glb";

  uploadStatus.textContent = "Loading default model...";
  uploadStatus.style.color = "var(--primary)";

  loader.load(
    path,
    (gltf) => {
      if (robot) scene.remove(robot);
      robot = gltf.scene;

      const box = new THREE.Box3().setFromObject(robot);
      const center = box.getCenter(new THREE.Vector3());
      const size = box.getSize(new THREE.Vector3());

      robot.position.sub(center);
      const scale = 5 / Math.max(size.x, size.y, size.z);
      robot.scale.setScalar(scale);

      scene.add(robot);
      loadingSpinner.classList.add("hidden");
      uploadStatus.textContent = "✓ Model loaded successfully";
      uploadStatus.style.color = "#00ff88";
    },
    (xhr) => {
      if (xhr.total) {
        const p = Math.round((xhr.loaded / xhr.total) * 100);
        loadingText.textContent = `Loading... ${p}%`;
      }
    },
    () => {
      uploadStatus.textContent = "⚠️ Default model not found. Upload your own.";
      uploadStatus.style.color = "#ffaa00";
      loadingSpinner.classList.add("hidden");
      loadFallbackModel();
    },
  );
}

// ===== FALLBACK MODEL =====
function loadFallbackModel() {
  robot = new THREE.Mesh(
    new THREE.BoxGeometry(2, 3, 1.5),
    new THREE.MeshPhongMaterial({ color: 0x00d4ff }),
  );
  scene.add(robot);
}

loadDefaultModel();

// ===== UPLOAD MODEL =====
modelUpload.addEventListener("change", (e) => {
  const file = e.target.files[0];
  if (!file) return;

  uploadStatus.textContent = "Loading model...";
  uploadStatus.style.color = "var(--primary)";

  const reader = new FileReader();
  reader.onload = (ev) => {
    const url = URL.createObjectURL(new Blob([ev.target.result]));
    const loader = new THREE.GLTFLoader();

    loader.load(
      url,
      (gltf) => {
        if (robot) scene.remove(robot);
        robot = gltf.scene;

        const box = new THREE.Box3().setFromObject(robot);
        const center = box.getCenter(new THREE.Vector3());
        const size = box.getSize(new THREE.Vector3());

        robot.position.sub(center);
        robot.scale.setScalar(5 / Math.max(size.x, size.y, size.z));

        scene.add(robot);
        uploadStatus.textContent = "✓ Model uploaded!";
        uploadStatus.style.color = "#00ff88";
      },
      undefined,
      () => {
        uploadStatus.textContent = "✗ Failed to load model";
        uploadStatus.style.color = "#ff4444";
      },
    );
  };
  reader.readAsArrayBuffer(file);
});

// ===== ANIMATION LOOP =====
function animate() {
  requestAnimationFrame(animate);
  controls.update();
  renderer.render(scene, camera);
}
animate();

// Resize handler
window.addEventListener("resize", () => {
  const w = canvas.offsetWidth;
  const h = canvas.offsetHeight;
  renderer.setSize(w, h);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
});

// ===== CHAT FUNCTIONALITY =====
const chatMessages = document.getElementById("chatMessages");
const chatInput = document.getElementById("chatInput");
const sendButton = document.getElementById("sendButton");
const voiceButton = document.getElementById("voiceButton");
const speakButton = document.getElementById("speakButton");

let isListening = false;
let recognition = null;
let dataset = [];
let voices = [];
let voiceEnabled = true;
let currentVoice = null;

// Voice settings
let voiceSettings = {
  rate: 1,
  pitch: 1,
  volume: 0.8,
};

// Load dataset
async function loadDataset() {
  try {
    const response = await fetch("dataset/final_dataset_lirav2.1.jsonl");
    const text = await response.text();
    const lines = text.trim().split("\n");
    dataset = lines.map((line) => JSON.parse(line));
    console.log("Dataset loaded:", dataset.length, "entries");

    // Populate website content after dataset loads
    populateWebsiteContent();
  } catch (error) {
    console.error("Failed to load dataset:", error);
    // Fallback to hardcoded responses if dataset fails to load
  }
}

// Initialize speech recognition if available
if ("webkitSpeechRecognition" in window || "SpeechRecognition" in window) {
  const SpeechRecognition =
    window.SpeechRecognition || window.webkitSpeechRecognition;
  recognition = new SpeechRecognition();
  recognition.continuous = false;
  recognition.interimResults = false;
  recognition.lang = "en-US";

  recognition.onresult = (event) => {
    const transcript = event.results[0][0].transcript;
    chatInput.value = transcript;
    // Speak the user's voice input for confirmation
    speakText(`You said: ${transcript}`);
    sendMessage(transcript);
  };

  recognition.onend = () => {
    isListening = false;
    voiceButton.textContent = "🎤";
    voiceButton.style.background = "rgba(0, 212, 255, 0.1)";
  };

  recognition.onerror = () => {
    isListening = false;
    voiceButton.textContent = "🎤";
    voiceButton.style.background = "rgba(0, 212, 255, 0.1)";
    addMessage("Sorry, I couldn't hear you. Please try again.", "bot");
  };
}

// Load dataset on page load
loadDataset();

// Populate website content from dataset
function populateWebsiteContent() {
  if (dataset.length === 0) {
    console.log("Dataset not loaded yet, will retry...");
    setTimeout(populateWebsiteContent, 1000);
    return;
  }

  // Group dataset by categories
  const contentByCategory = {};
  dataset.forEach((item) => {
    if (!contentByCategory[item.category]) {
      contentByCategory[item.category] = [];
    }
    contentByCategory[item.category].push(item);
  });

  // Populate hero section
  populateHeroSection(contentByCategory);

  // Populate background section
  populateBackgroundSection(contentByCategory);

  // Populate developers section
  populateDevelopersSection(contentByCategory);

  // Populate commands section
  populateCommandsSection(contentByCategory);

  // Populate chat section
  populateChatSection(contentByCategory);

  // Populate footer
  populateFooter(contentByCategory);

  console.log("Website content populated from dataset");
}

function populateFooter(contentByCategory) {
  const footerCopyright = document.querySelector(
    '[data-content="footer-copyright"]',
  );
  if (footerCopyright) {
    footerCopyright.textContent =
      "© 2026 Liceo de Cagayan University. All rights reserved.";
  }

  const footerCredits = document.querySelector(
    '[data-content="footer-credits"]',
  );
  if (footerCredits) {
    footerCredits.textContent =
      "Developed by Jun Jerome Balagot, Philip Asa, and John Michael Zarate";
  }
}

function populateChatSection(contentByCategory) {
  const chatTitle = document.querySelector('[data-content="chat-title"]');
  if (chatTitle) {
    chatTitle.textContent = "Interact with LIRA 2.0";
  }
}

function populateHeroSection(contentByCategory) {
  // Hero title - use LIRA introduction
  const liraIntro = contentByCategory.about_lira?.find((item) =>
    item.instruction.toLowerCase().includes("what is lira"),
  );
  if (liraIntro) {
    const titleElement = document.querySelector('[data-content="hero-title"]');
    if (titleElement) {
      titleElement.textContent = "Welcome to LIRA 2.0";
    }

    const subtitleElement = document.querySelector(
      '[data-content="hero-subtitle"]',
    );
    if (subtitleElement) {
      subtitleElement.textContent =
        "Liceo Information Resource Assistant - Your AI Campus Guide";
    }
  }

  // Update navigation
  const navLogo = document.querySelector('[data-content="nav-logo"]');
  if (navLogo) navLogo.textContent = "LIRA 2.0";

  const navHome = document.querySelector('[data-content="nav-home"]');
  if (navHome) navHome.textContent = "Home";

  const navBackground = document.querySelector(
    '[data-content="nav-background"]',
  );
  if (navBackground) navBackground.textContent = "About";

  const navDevelopers = document.querySelector(
    '[data-content="nav-developers"]',
  );
  if (navDevelopers) navDevelopers.textContent = "Creators";

  const navCommands = document.querySelector('[data-content="nav-commands"]');
  if (navCommands) navCommands.textContent = "Commands";

  const navChat = document.querySelector('[data-content="nav-chat"]');
  if (navChat) navChat.textContent = "Chat";
}

function populateBackgroundSection(contentByCategory) {
  // Background title
  const backgroundTitle = document.querySelector(
    '[data-content="background-title"]',
  );
  if (backgroundTitle) {
    backgroundTitle.textContent = "About LIRA 2.0";
  }

  // Background description - use LIRA description
  const liraDesc = contentByCategory.about_lira?.find((item) =>
    item.instruction.toLowerCase().includes("what is lira 2.0"),
  );
  if (liraDesc) {
    const descElement = document.querySelector(
      '[data-content="background-description"]',
    );
    if (descElement) {
      descElement.textContent = liraDesc.output;
    }

    const readButton = document.querySelector(
      '[data-content="background-read-text"]',
    );
    if (readButton) {
      readButton.setAttribute("data-text", liraDesc.output);
    }
  }

  // Features title
  const featuresTitle = document.querySelector(
    '[data-content="features-title"]',
  );
  if (featuresTitle) {
    featuresTitle.textContent = "Capabilities";
  }

  // Features - use LIRA capabilities
  const capabilities = contentByCategory.about_lira?.find((item) =>
    item.instruction.toLowerCase().includes("what can lira"),
  );
  if (capabilities) {
    const featuresList = document.querySelector(
      '[data-content="features-list"]',
    );
    if (featuresList) {
      // Parse capabilities into list items
      const features = [
        "Answering questions about university policies",
        "Providing academic program information",
        "Campus facilities and enrollment guidance",
        "Research and learning activity support",
      ];
      featuresList.innerHTML = features
        .map((feature) => `<li>${feature}</li>`)
        .join("");
    }
  }

  // Applications title
  const applicationsTitle = document.querySelector(
    '[data-content="applications-title"]',
  );
  if (applicationsTitle) {
    applicationsTitle.textContent = "Target Users";
  }

  // Applications
  const applicationsList = document.querySelector(
    '[data-content="applications-list"]',
  );
  if (applicationsList) {
    const applications = [
      "Students seeking academic information",
      "Faculty members needing assistance",
      "Staff requiring administrative support",
      "Visitors exploring campus services",
    ];
    applicationsList.innerHTML = applications
      .map((app) => `<li>${app}</li>`)
      .join("");
  }
}

function populateDevelopersSection(contentByCategory) {
  // Update section title
  const developersTitle = document.querySelector(
    '[data-content="developers-title"]',
  );
  if (developersTitle) {
    developersTitle.textContent = "Meet the Creators";
  }

  // Get developer information from officials category
  const officials = contentByCategory.officials || [];

  // Use the creators information
  const creators = contentByCategory.about_lira?.find((item) =>
    item.instruction.toLowerCase().includes("who created"),
  );

  if (creators) {
    const creatorText = creators.output;
    // Extract names from the creator text
    const names = ["Jun Jerome Balagot", "Philip Asa", "John Michael Zarate"];
    const roles = ["Project Lead", "Technical Advisor", "System Architect"];
    const descriptions = [
      "Senior High School D-I-T-L-S Teacher specializing in AI development",
      "Senior High School D-I-T-L-S Teacher focusing on technical implementation",
      "Senior High School D-I-T-L-S Teacher handling system architecture",
    ];

    for (let i = 0; i < 3; i++) {
      const nameElement = document.querySelector(
        `[data-content="developer-${i + 1}-name"]`,
      );
      const roleElement = document.querySelector(
        `[data-content="developer-${i + 1}-role"]`,
      );
      const descElement = document.querySelector(
        `[data-content="developer-${i + 1}-description"]`,
      );

      if (nameElement)
        nameElement.textContent = names[i] || `Developer ${i + 1}`;
      if (roleElement) roleElement.textContent = roles[i] || "LIRA Developer";
      if (descElement)
        descElement.textContent =
          descriptions[i] || "Contributed to LIRA 2.0 development";
    }
  }
}

function populateCommandsSection(contentByCategory) {
  // Update section title
  const commandsTitle = document.querySelector(
    '[data-content="commands-title"]',
  );
  if (commandsTitle) {
    commandsTitle.textContent = "How to Interact";
  }

  // Commands description
  const commandsDesc = document.querySelector(
    '[data-content="commands-description"]',
  );
  if (commandsDesc) {
    commandsDesc.textContent =
      "Here are some example commands you can use with LIRA 2.0. These demonstrate the assistant's capabilities and how to interact with it.";
  }

  // Commands list - use greeting and about_lira examples
  const commandsList = document.querySelector('[data-content="commands-list"]');
  if (commandsList) {
    const sampleCommands = [
      '"Hello LIRA" - Greet the assistant',
      '"What is LIRA?" - Learn about the system',
      '"Who developed LIRA?" - Meet the creators',
      '"What can LIRA do?" - Discover capabilities',
    ];
    commandsList.innerHTML = sampleCommands
      .map(
        (cmd) =>
          `<li><code>${cmd.split(" - ")[0]}</code> - ${cmd.split(" - ")[1]}</li>`,
      )
      .join("");
  }

  // Read aloud text
  const readButton = document.querySelector(
    '[data-content="commands-read-text"]',
  );
  if (readButton) {
    const readText =
      "Here are some example commands you can use with LIRA 2.0. Voice Commands: Hello LIRA - Greet the assistant, What is LIRA - Learn about the system, Who developed LIRA - Meet the creators.";
    readButton.setAttribute("data-text", readText);
  }
}

// Initialize content population after dataset loads
setTimeout(populateWebsiteContent, 1500);

// Voice controls
const voiceToggle = document.getElementById("voiceToggle");
const voiceSelect = document.getElementById("voiceSelect");
const voiceRate = document.getElementById("voiceRate");
const voicePitch = document.getElementById("voicePitch");
const voiceVolume = document.getElementById("voiceVolume");

// Load voices when available
if ("speechSynthesis" in window) {
  speechSynthesis.onvoiceschanged = loadVoices;
  loadVoices();
}

function loadVoices() {
  voices = speechSynthesis.getVoices();

  // Clear existing options
  voiceSelect.innerHTML = '<option value="">Default Voice</option>';

  // Add available voices
  voices.forEach((voice, index) => {
    const option = document.createElement("option");
    option.value = index;
    option.textContent = `${voice.name} (${voice.lang})`;
    voiceSelect.appendChild(option);

    // Set a good default voice (prefer English voices)
    if (
      !currentVoice &&
      (voice.lang.startsWith("en") ||
        voice.name.toLowerCase().includes("english"))
    ) {
      currentVoice = voice;
      voiceSelect.value = index;
    }
  });
}

// Voice control event listeners
voiceToggle.addEventListener("click", () => {
  voiceEnabled = !voiceEnabled;
  voiceToggle.classList.toggle("active", voiceEnabled);
  voiceToggle.textContent = voiceEnabled ? "🔊 Voice: ON" : "🔇 Voice: OFF";
});

voiceSelect.addEventListener("change", (e) => {
  const voiceIndex = parseInt(e.target.value);
  currentVoice = voices[voiceIndex] || null;
});

voiceRate.addEventListener("input", (e) => {
  voiceSettings.rate = parseFloat(e.target.value);
});

voicePitch.addEventListener("input", (e) => {
  voiceSettings.pitch = parseFloat(e.target.value);
});

voiceVolume.addEventListener("input", (e) => {
  voiceSettings.volume = parseFloat(e.target.value);
});

// Enhanced speech synthesis function
function speakText(text) {
  if (!voiceEnabled || !("speechSynthesis" in window)) return;

  // Cancel any ongoing speech
  speechSynthesis.cancel();

  const utterance = new SpeechSynthesisUtterance(text);

  // Apply voice settings
  utterance.rate = voiceSettings.rate;
  utterance.pitch = voiceSettings.pitch;
  utterance.volume = voiceSettings.volume;

  // Set voice if selected
  if (currentVoice) {
    utterance.voice = currentVoice;
  }

  // Add event listeners for better UX
  utterance.onstart = () => {
    console.log("Speech started");
  };

  utterance.onend = () => {
    console.log("Speech ended");
  };

  utterance.onerror = (e) => {
    console.error("Speech synthesis error:", e);
  };

  speechSynthesis.speak(utterance);
}

// Add message to chat
function addMessage(text, sender = "bot") {
  const messageDiv = document.createElement("div");
  messageDiv.className = `message ${sender}-message`;

  const avatar = document.createElement("div");
  avatar.className = "message-avatar";
  avatar.textContent = sender === "bot" ? "🤖" : "👤";

  const content = document.createElement("div");
  content.className = "message-content";
  content.innerHTML = `<p>${text}</p>`;

  messageDiv.appendChild(avatar);
  messageDiv.appendChild(content);
  chatMessages.appendChild(messageDiv);

  chatMessages.scrollTop = chatMessages.scrollHeight;
}

// Simple string similarity function (Levenshtein distance approximation)
function stringSimilarity(str1, str2) {
  const longer = str1.length > str2.length ? str1 : str2;
  const shorter = str1.length > str2.length ? str2 : str1;

  if (longer.length === 0) return 1.0;

  const distance = levenshteinDistance(longer, shorter);
  return (longer.length - distance) / longer.length;
}

function levenshteinDistance(str1, str2) {
  const matrix = [];

  for (let i = 0; i <= str2.length; i++) {
    matrix[i] = [i];
  }

  for (let j = 0; j <= str1.length; j++) {
    matrix[0][j] = j;
  }

  for (let i = 1; i <= str2.length; i++) {
    for (let j = 1; j <= str1.length; j++) {
      if (str2.charAt(i - 1) === str1.charAt(j - 1)) {
        matrix[i][j] = matrix[i - 1][j - 1];
      } else {
        matrix[i][j] = Math.min(
          matrix[i - 1][j - 1] + 1,
          matrix[i][j - 1] + 1,
          matrix[i - 1][j] + 1,
        );
      }
    }
  }

  return matrix[str2.length][str1.length];
}

// Simple chatbot responses
async function getBotResponse(message) {
  if (dataset.length === 0) {
    // Fallback responses if dataset not loaded
    return getFallbackResponse(message);
  }

  const lowerMessage = message.toLowerCase().trim();

  // Find best matching instruction
  let bestMatch = null;
  let bestSimilarity = 0;

  for (const item of dataset) {
    const instruction = item.instruction.toLowerCase().trim();
    const similarity = stringSimilarity(lowerMessage, instruction);

    if (similarity > bestSimilarity && similarity > 0.6) {
      // Threshold for matching
      bestSimilarity = similarity;
      bestMatch = item;
    }
  }

  if (bestMatch) {
    return bestMatch.output;
  }

  // If no good match, try keyword matching for categories
  const categoryResponses = {
    greeting: "Hello! How can I assist you today?",
    about_lira:
      "I am LIRA 2.0, the Liceo Information Resource Assistant. I'm here to help with information about Liceo de Cagayan University.",
    university_info:
      "Liceo de Cagayan University is a leading educational institution in Cagayan de Oro, Philippines. Would you like to know more about our history, vision, or programs?",
    vision_mission:
      "Our vision is to be a leading university enabling people to achieve productive lives in service of God and society. Our mission is to deliver relevant world-class education.",
    core_values:
      "Our core values are Excellence, Integrity, Loyalty, Discipline, and Service.",
    officials:
      "For information about university officials, please specify who you're looking for.",
    enrollment:
      "For enrollment information, please visit our admissions office or check our website for requirements and procedures.",
    facilities:
      "Liceo de Cagayan University has modern facilities including classrooms, laboratories, libraries, and sports facilities.",
    scholarships:
      "We offer various scholarship programs. Please contact our student affairs office for more details.",
    policies:
      "For university policies, please refer to our student handbook or contact the appropriate department.",
    activities:
      "We have various student activities and organizations. Check our student affairs office for current events.",
  };

  // Check for keywords in message
  for (const [category, response] of Object.entries(categoryResponses)) {
    const keywords = getCategoryKeywords(category);
    if (keywords.some((keyword) => lowerMessage.includes(keyword))) {
      return response;
    }
  }

  // If no match found in dataset or categories, use LLM
  try {
    const llmResponse = await callLLM(message);
    return llmResponse;
  } catch (error) {
    console.error("LLM call failed:", error);
    // Default response if LLM fails
    return "I'm sorry, I don't have specific information about that. Could you please rephrase your question or ask about university information, enrollment, facilities, or other campus-related topics?";
  }
}

// Call LLM API (using Hugging Face free inference)
async function callLLM(message) {
  const API_URL =
    "https://api-inference.huggingface.co/models/microsoft/DialoGPT-medium";

  // Add context about LIRA and university
  const context = `You are LIRA 2.0, the Liceo Information Resource Assistant for Liceo de Cagayan University. 
  You help students, faculty, and staff with information about the university. 
  If you don't know something specific, be helpful and suggest where they can find more information.
  User question: ${message}`;

  try {
    const response = await fetch(API_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        inputs: context,
        parameters: {
          max_length: 150,
          temperature: 0.7,
          do_sample: true,
          pad_token_id: 50256,
        },
        options: {
          wait_for_model: true,
        },
      }),
    });

    if (!response.ok) {
      throw new Error(`HTTP error! status: ${response.status}`);
    }

    const result = await response.json();

    // Extract the generated text
    if (result && result.length > 0 && result[0].generated_text) {
      // Remove the context from the response
      let generatedText = result[0].generated_text.replace(context, "").trim();

      // Clean up the response
      if (generatedText.startsWith("?")) {
        generatedText = generatedText.substring(1).trim();
      }

      return (
        generatedText ||
        "I'm processing your question. Could you please ask about university-related topics?"
      );
    }

    throw new Error("Invalid response format");
  } catch (error) {
    console.error("LLM API error:", error);
    throw error;
  }
}

function getCategoryKeywords(category) {
  const keywordMap = {
    greeting: [
      "hello",
      "hi",
      "good morning",
      "good afternoon",
      "good evening",
      "hey",
    ],
    about_lira: ["who are you", "what are you", "lira", "assistant"],
    university_info: [
      "liceo",
      "university",
      "school",
      "college",
      "history",
      "about",
    ],
    vision_mission: ["vision", "mission", "goal", "objective"],
    core_values: [
      "values",
      "core",
      "excellence",
      "integrity",
      "loyalty",
      "discipline",
      "service",
    ],
    officials: ["president", "chairman", "chairwoman", "officer", "director"],
    enrollment: ["enroll", "admission", "apply", "requirements", "procedure"],
    facilities: [
      "facility",
      "building",
      "library",
      "laboratory",
      "gym",
      "sports",
    ],
    scholarships: ["scholarship", "financial aid", "grant", "funding"],
    policies: ["policy", "rules", "regulation", "handbook"],
    activities: ["activity", "event", "organization", "club", "student"],
  };

  return keywordMap[category] || [];
}

// Fallback responses (original hardcoded)
function getFallbackResponse(message) {
  const lowerMessage = message.toLowerCase();

  if (lowerMessage.includes("hello") || lowerMessage.includes("hi")) {
    return "Hello! How can I assist you today?";
  } else if (
    lowerMessage.includes("developer") ||
    lowerMessage.includes("who made you")
  ) {
    return "I was developed by the talented team at Liceo de Cagayan University, including Dr. John Smith, Prof. Jane Doe, and Mr. Alex Johnson.";
  } else if (lowerMessage.includes("joke")) {
    const jokes = [
      "Why did the robot go on a diet? Because he had too many bytes!",
      "What do you call a robot that always takes the longest path? R2-Detour!",
      "Why was the robot bad at comedy? His timing was always off by a microsecond!",
    ];
    return jokes[Math.floor(Math.random() * jokes.length)];
  } else if (
    lowerMessage.includes("temperature") ||
    lowerMessage.includes("weather")
  ) {
    return "I'm sorry, I don't have access to real-time environmental sensors right now. In a real deployment, I could provide temperature readings!";
  } else if (
    lowerMessage.includes("capabilities") ||
    lowerMessage.includes("what can you do")
  ) {
    return "I can assist with educational demonstrations, voice commands, autonomous navigation, and interactive learning. I'm designed to enhance STEM education!";
  } else if (lowerMessage.includes("thank")) {
    return "You're welcome! Is there anything else I can help you with?";
  } else {
    return "That's an interesting question! I'm still learning, but I'm designed to help with robotics education and demonstrations. What would you like to know more about?";
  }
}

// Send message
async function sendMessage(text = null) {
  const message = text || chatInput.value.trim();
  if (!message) return;

  addMessage(message, "user");
  chatInput.value = "";

  // Show typing indicator
  addTypingIndicator();

  try {
    // Simulate typing delay
    await new Promise((resolve) =>
      setTimeout(resolve, 500 + Math.random() * 1000),
    );

    const response = await getBotResponse(message);
    removeTypingIndicator();
    addMessage(response, "bot");

    // Use enhanced speech synthesis for bot responses
    speakText(response);
  } catch (error) {
    removeTypingIndicator();
    addMessage(
      "Sorry, I'm having trouble processing your request right now. Please try again.",
      "bot",
    );
    console.error("Error in sendMessage:", error);
  }
}

// Add typing indicator
function addTypingIndicator() {
  const typingDiv = document.createElement("div");
  typingDiv.className = "message bot-message typing-indicator";
  typingDiv.id = "typingIndicator";

  const avatar = document.createElement("div");
  avatar.className = "message-avatar";
  avatar.textContent = "🤖";

  const content = document.createElement("div");
  content.className = "message-content";
  content.innerHTML =
    '<div class="typing-dots"><span></span><span></span><span></span></div>';

  typingDiv.appendChild(avatar);
  typingDiv.appendChild(content);
  chatMessages.appendChild(typingDiv);
  chatMessages.scrollTop = chatMessages.scrollHeight;
}

// Remove typing indicator
function removeTypingIndicator() {
  const indicator = document.getElementById("typingIndicator");
  if (indicator) {
    indicator.remove();
  }
}

// Event listeners
sendButton.addEventListener("click", () => sendMessage());

speakButton.addEventListener("click", () => {
  const text = chatInput.value.trim();
  if (text) {
    speakText(text);
  }
});

chatInput.addEventListener("keypress", (e) => {
  if (e.key === "Enter") {
    sendMessage();
  }
});

voiceButton.addEventListener("click", () => {
  if (!recognition) {
    addMessage("Voice recognition is not supported in your browser.", "bot");
    return;
  }

  if (isListening) {
    recognition.stop();
  } else {
    isListening = true;
    voiceButton.textContent = "🎙️";
    voiceButton.style.background = "rgba(255, 170, 0, 0.2)";
    recognition.start();
  }
});
