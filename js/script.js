
// Navbar scroll effect
window.addEventListener('scroll', () => {
    const navbar = document.getElementById('navbar');
    navbar.classList.toggle('scrolled', window.scrollY > 100);
});

// Mobile menu toggle
const hamburger = document.getElementById('hamburger');
const navMenu = document.getElementById('nav-menu');

hamburger.addEventListener('click', () => {
    navMenu.classList.toggle('active');
});

document.querySelectorAll('.nav-menu a').forEach(link => {
    link.addEventListener('click', () => {
        navMenu.classList.remove('active');
    });
});

// Smooth scrolling
document.querySelectorAll('a[href^="#"]').forEach(anchor => {
    anchor.addEventListener('click', function (e) {
        e.preventDefault();
        const target = document.querySelector(this.getAttribute('href'));
        target?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
});

// Read aloud
document.querySelectorAll('.read-aloud').forEach(button => {
    button.addEventListener('click', () => {
        const text = button.dataset.text;
        speechSynthesis.speak(new SpeechSynthesisUtterance(text));
    });
});

// ===== THREE.JS SETUP =====
const canvas = document.getElementById('robot-canvas');
const loadingSpinner = document.getElementById('loadingSpinner');
const loadingText = document.getElementById('loadingText');
const uploadStatus = document.getElementById('uploadStatus');
const modelUpload = document.getElementById('modelUpload');

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(
    75,
    canvas.offsetWidth / canvas.offsetHeight,
    0.1,
    1000
);

const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
renderer.setSize(canvas.offsetWidth, canvas.offsetHeight);
renderer.setClearColor(0x0a0e27, 0.5);
canvas.appendChild(renderer.domElement);

// Lights
scene.add(new THREE.AmbientLight(0xffffff, 0.8));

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
    const path = 'models/lirah_robot.glb';

    uploadStatus.textContent = 'Loading default model...';
    uploadStatus.style.color = 'var(--primary)';

    loader.load(
        path,
        gltf => {
            if (robot) scene.remove(robot);
            robot = gltf.scene;

            const box = new THREE.Box3().setFromObject(robot);
            const center = box.getCenter(new THREE.Vector3());
            const size = box.getSize(new THREE.Vector3());

            robot.position.sub(center);
            const scale = 5 / Math.max(size.x, size.y, size.z);
            robot.scale.setScalar(scale);

            scene.add(robot);
            loadingSpinner.classList.add('hidden');
            uploadStatus.textContent = '✓ Model loaded successfully';
            uploadStatus.style.color = '#00ff88';
        },
        xhr => {
            if (xhr.total) {
                const p = Math.round((xhr.loaded / xhr.total) * 100);
                loadingText.textContent = `Loading... ${p}%`;
            }
        },
        () => {
            uploadStatus.textContent = '⚠️ Default model not found. Upload your own.';
            uploadStatus.style.color = '#ffaa00';
            loadingSpinner.classList.add('hidden');
            loadFallbackModel();
        }
    );
}

// ===== FALLBACK MODEL =====
function loadFallbackModel() {
    robot = new THREE.Mesh(
        new THREE.BoxGeometry(2, 3, 1.5),
        new THREE.MeshPhongMaterial({ color: 0x00d4ff })
    );
    scene.add(robot);
}

loadDefaultModel();

// ===== UPLOAD MODEL =====
modelUpload.addEventListener('change', e => {
    const file = e.target.files[0];
    if (!file) return;

    uploadStatus.textContent = 'Loading model...';
    uploadStatus.style.color = 'var(--primary)';

    const reader = new FileReader();
    reader.onload = ev => {
        const url = URL.createObjectURL(new Blob([ev.target.result]));
        const loader = new THREE.GLTFLoader();

        loader.load(
            url,
            gltf => {
                if (robot) scene.remove(robot);
                robot = gltf.scene;

                const box = new THREE.Box3().setFromObject(robot);
                const center = box.getCenter(new THREE.Vector3());
                const size = box.getSize(new THREE.Vector3());

                robot.position.sub(center);
                robot.scale.setScalar(5 / Math.max(size.x, size.y, size.z));

                scene.add(robot);
                uploadStatus.textContent = '✓ Model uploaded!';
                uploadStatus.style.color = '#00ff88';
            },
            undefined,
            () => {
                uploadStatus.textContent = '✗ Failed to load model';
                uploadStatus.style.color = '#ff4444';
            }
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
window.addEventListener('resize', () => {
    const w = canvas.offsetWidth;
    const h = canvas.offsetHeight;
    renderer.setSize(w, h);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
});