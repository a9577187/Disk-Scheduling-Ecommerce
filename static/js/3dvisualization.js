import * as THREE from 'https://cdn.skypack.dev/three@0.132.2';
import { OrbitControls } from 'https://cdn.skypack.dev/three@0.132.2/examples/jsm/controls/OrbitControls.js';

class ShoppingVisualization {
    constructor(containerId) {
        this.container = document.getElementById(containerId);
        this.scene = new THREE.Scene();
        this.camera = new THREE.PerspectiveCamera(75, window.innerWidth / window.innerHeight, 0.1, 1000);
        this.renderer = new THREE.WebGLRenderer({ antialias: true });
        this.controls = null;
        this.products = new Map();
        this.robotModel = null;
        
        this.init();
    }

    init() {
        // Setup renderer
        this.renderer.setSize(window.innerWidth, window.innerHeight);
        this.renderer.setClearColor(0xf0f0f0);
        this.container.appendChild(this.renderer.domElement);

        // Setup camera
        this.camera.position.set(0, 5, 10);
        this.controls = new OrbitControls(this.camera, this.renderer.domElement);

        // Add lights
        const ambientLight = new THREE.AmbientLight(0xffffff, 0.6);
        this.scene.add(ambientLight);
        const directionalLight = new THREE.DirectionalLight(0xffffff, 0.8);
        directionalLight.position.set(10, 10, 10);
        this.scene.add(directionalLight);

        // Create warehouse floor
        const floorGeometry = new THREE.PlaneGeometry(20, 20);
        const floorMaterial = new THREE.MeshStandardMaterial({ color: 0xcccccc });
        const floor = new THREE.Mesh(floorGeometry, floorMaterial);
        floor.rotation.x = -Math.PI / 2;
        this.scene.add(floor);

        // Create shelves
        this.createShelves();

        // Create robot
        this.createRobot();

        // Start animation loop
        this.animate();

        // Handle window resize
        window.addEventListener('resize', () => this.onWindowResize());
    }

    createShelves() {
        const shelfGeometry = new THREE.BoxGeometry(1, 2, 0.5);
        const shelfMaterial = new THREE.MeshStandardMaterial({ color: 0x808080 });

        for (let i = -8; i <= 8; i += 2) {
            const shelf = new THREE.Mesh(shelfGeometry, shelfMaterial);
            shelf.position.set(i, 1, -5);
            this.scene.add(shelf);

            // Add random products on shelves
            this.addRandomProducts(i, 1.5, -5);
        }
    }

    addRandomProducts(x, y, z) {
        const productGeometry = new THREE.BoxGeometry(0.3, 0.3, 0.3);
        const colors = [0xff0000, 0x00ff00, 0x0000ff, 0xff00ff, 0xffff00];

        for (let i = 0; i < 3; i++) {
            const color = colors[Math.floor(Math.random() * colors.length)];
            const productMaterial = new THREE.MeshStandardMaterial({ color });
            const product = new THREE.Mesh(productGeometry, productMaterial);
            product.position.set(x, y + (i * 0.4), z + 0.3);
            this.scene.add(product);
            this.products.set(`product_${x}_${i}`, product);
        }
    }

    createRobot() {
        const robotGeometry = new THREE.CylinderGeometry(0.3, 0.3, 1, 32);
        const robotMaterial = new THREE.MeshStandardMaterial({ color: 0x00ff00 });
        this.robotModel = new THREE.Mesh(robotGeometry, robotMaterial);
        this.robotModel.position.set(0, 0.5, 0);
        this.scene.add(this.robotModel);
    }

    moveRobotTo(x, y, z, duration = 1000) {
        const startPosition = this.robotModel.position.clone();
        const endPosition = new THREE.Vector3(x, y, z);
        const startTime = Date.now();

        const animate = () => {
            const currentTime = Date.now();
            const elapsed = currentTime - startTime;
            const progress = Math.min(elapsed / duration, 1);

            if (progress < 1) {
                this.robotModel.position.lerpVectors(startPosition, endPosition, progress);
                requestAnimationFrame(animate);
            }
        };

        animate();
    }

    onWindowResize() {
        this.camera.aspect = window.innerWidth / window.innerHeight;
        this.camera.updateProjectionMatrix();
        this.renderer.setSize(window.innerWidth, window.innerHeight);
    }

    animate() {
        requestAnimationFrame(() => this.animate());
        this.controls.update();
        this.renderer.render(this.scene, this.camera);
    }

    pickProduct(productId) {
        const product = this.products.get(productId);
        if (product) {
            const position = product.position;
            this.moveRobotTo(position.x, 0.5, position.z);
        }
    }
}

export default ShoppingVisualization;