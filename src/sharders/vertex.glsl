  uniform float uHover;
          uniform float uWave;
          uniform float uTime;
          uniform float uRotation;
          varying vec2 vUv;
          
          void main() {
            vUv = uv;
            vec3 pos = position;
            
            // Wave distortion effect
            float wave = sin(pos.x * 0.02 + uTime * 2.0) * cos(pos.y * 0.02 + uTime * 2.0);
            pos.z += wave * uWave * 20.0;
            
            // Subtle 3D rotation on hover
            float angle = uRotation * 0.01;
            float cosA = cos(angle);
            float sinA = sin(angle);
            mat3 rotationY = mat3(
              cosA, 0.0, sinA,
              0.0, 1.0, 0.0,
              -sinA, 0.0, cosA
            );
            pos = rotationY * pos;
            
            gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
          }