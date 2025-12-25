 uniform sampler2D uTexture;
          uniform vec2 uMouse;
          uniform float uHover;
          uniform float uTime;
          uniform float uRGBShift;
          uniform float uWave;
          varying vec2 vUv;

          // Noise function for grain effect
          float random(vec2 st) {
            return fract(sin(dot(st.xy, vec2(12.9898, 78.233))) * 43758.5453123);
          }

          void main() {
            // Pixelated block effect
            float blocks = 8.0;
            vec2 blockUv = floor(vUv * blocks) / blocks;
            float distance = length(blockUv - uMouse);
            float effect = smoothstep(0.5, 0.0, distance);
            
            // Multi-directional distortion
            vec2 distortion = vec2(
              sin(uTime * 3.0 + vUv.y * 10.0) * 0.01,
              cos(uTime * 2.0 + vUv.x * 10.0) * 0.01
            ) * effect * uHover;
            
            distortion += vec2(0.025) * effect * uHover;
            
            // RGB chromatic aberration with dynamic shift
            float shift = uRGBShift * 0.006 * (1.0 + sin(uTime * 5.0) * 0.3);
            vec4 texR = texture2D(uTexture, vUv + distortion + vec2(shift, shift * 0.5));
            vec4 texG = texture2D(uTexture, vUv + distortion);
            vec4 texB = texture2D(uTexture, vUv + distortion - vec2(shift, -shift * 0.5));
            
            float alpha = texG.a;
            vec3 finalRGB = vec3(texR.r, texG.g, texB.b);
            
            // Color grading on hover
            finalRGB = mix(finalRGB, finalRGB * vec3(1.2, 1.0, 1.3), uHover * 0.4);
            
            // Brightness pulse
            finalRGB += 0.12 * uHover * (1.0 + sin(uTime * 8.0) * 0.2);
            
            // Film grain effect
            float grain = random(vUv + uTime * 0.1) * 0.2;
            finalRGB += grain * uHover;
            
            // Vignette effect on hover
            vec2 center = vUv - 0.5;
            float vignette = 1.0 - length(center) * 0.8;
            finalRGB = mix(finalRGB, finalRGB * vignette, uHover * 0.3);
            
            // Saturation boost
            float luminance = dot(finalRGB, vec3(0.299, 0.587, 0.114));
            finalRGB = mix(vec3(luminance), finalRGB, 1.0 + uHover * 0.5);
            
            gl_FragColor = vec4(finalRGB, alpha);
          }