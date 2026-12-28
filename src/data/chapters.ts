export interface Chapter {
  slug: string;
  num: string;
  title: string;          // rendered directly before titleAccent - include any needed trailing space
  titleAccent: string;    // part of the title rendered in accent colour
  blurb: string;
  status: 'ready' | 'soon';
  activities?: number;
}

export const chapters: Chapter[] = [
  {
    slug: 'units-and-dimensions',
    num: '01',
    title: 'Units & ',
    titleAccent: 'Dimensions',
    blurb: 'Sort quantities, build dimensional formulas, check equations, master vernier & screw gauge.',
    status: 'ready',
    activities: 18,
  },
  {
    slug: 'kinematics',
    num: '02',
    title: 'Kine',
    titleAccent: 'matics',
    blurb: 'Projectiles, motion graphs, relative motion - watch motion happen, then control it.',
    status: 'ready',
    activities: 5,
  },
  {
    slug: 'chemistry',
    num: '03',
    title: 'Chem',
    titleAccent: 'istry',
    blurb: 'Classification of elements - from how the periodic table was built to effective nuclear charge, shielding and atomic & ionic size trends.',
    status: 'ready',
    activities: 16,
  },
  {
    slug: 'thermometry',
    num: '04',
    title: 'Thermo',
    titleAccent: 'metry',
    blurb: 'There is no temperature sensor - only properties that change. Calibrate a scale, learn the one master formula, fix a faulty thermometer, then follow the gas thermometer down to absolute zero.',
    status: 'ready',
    activities: 13,
  },
  {
    slug: 'heat-transfer',
    num: '05',
    title: 'Heat ',
    titleAccent: 'Transfer',
    blurb: 'Conduction, convection and radiation - pins falling off a heated rod, dye tracing the currents in boiling water, and a black can that beats a shiny one even in a vacuum.',
    status: 'ready',
    activities: 6,
  },
  {
    slug: 'kinetic-theory',
    num: '06',
    title: 'Kinetic Theory ',
    titleAccent: 'of Gases',
    blurb: 'Pressure, temperature and speed from nothing but molecules bouncing off walls - the gas laws rebuilt from Newton.',
    status: 'ready',
    activities: 5,
  },
  {
    slug: 'thermodynamics',
    num: '07',
    title: 'Thermo',
    titleAccent: 'dynamics',
    blurb: 'Heat in, work out, energy kept - isolated, closed and open systems, the zeroth law behind every thermometer, and the first law dQ = dU + dW.',
    status: 'ready',
    activities: 12,
  },
  {
    slug: 'gravitation',
    num: '08',
    title: 'Gravi',
    titleAccent: 'tation',
    blurb: 'Explore Newton’s law of gravitation and the fields created by mass.',
    status: 'ready',
    activities: 6,
  },
  {
    slug: 'shm',
    num: '09',
    title: '',
    titleAccent: 'SHM',
    blurb: 'Explore oscillations and the defining features of simple harmonic motion.',
    status: 'ready',
    activities: 6,
  },
  {
    slug: 'fluid-mechanics',
    num: '10',
    title: 'Fluid ',
    titleAccent: 'Mechanics',
    blurb: 'Explore pressure, buoyancy, fluid flow and water jets.',
    status: 'ready',
    activities: 13,
  },
];
