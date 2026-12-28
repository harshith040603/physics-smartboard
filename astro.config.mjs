// @ts-check
import { defineConfig } from 'astro/config';

// https://astro.build/config
export default defineConfig({
  redirects: {
    '/fluid-mechanics/fluids-at-rest': '/fluid-mechanics/pressure-in-fluids',
    '/fluid-mechanics/buoyancy-and-flotation': '/fluid-mechanics/buoyancy-and-archimedes',
    '/fluid-mechanics/archimedes-and-flotation': '/fluid-mechanics/buoyancy-and-archimedes',
    '/fluid-mechanics/flotation-accelerating-fluids-and-flow': '/fluid-mechanics/flotation-and-melting-ice',
    '/fluid-mechanics/loads-tilted-liquids-and-continuity': '/fluid-mechanics/accelerating-fluids',
    '/fluid-mechanics/continuity-bernoulli-and-torricelli': '/fluid-mechanics/bernoulli-and-venturimeter',
    '/fluid-mechanics/torricelli-range-and-venturimeter': '/fluid-mechanics/lecture-7-extended',
  },
  build: { assets: 'assets' },
});
