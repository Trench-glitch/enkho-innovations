/**
 * ENKHO Autonomous Fleet & Operator Telemetry Fixtures.
 * Contains clean Demo dataset + Adversarial Worst-Case, Empty, One, and 1,000+ Row fixtures
 * built strictly from the `/break-ui` Worst-Case Catalog (`CATALOG.md`).
 */

export type NodeStatus = 'active' | 'calibrating' | 'invited' | 'expired';

export interface TelemetryNodeRecord {
  id: string;
  operatorName: string;
  operatorEmail: string;
  roleTitle?: string;
  clusterRegion: string;
  status: NodeStatus;
  statusLabel: string;
  throughputRps: number;
  latencyMs: number;
  avatarUrl?: string;
  tags: string[];
}

export interface TelemetryDataset {
  mode: 'demo' | 'worst' | 'empty' | 'one' | 'huge';
  clusterLabel: string;
  activeClusterCount: number;
  uptimePercent: number;
  nodes: TelemetryNodeRecord[];
}

export const DEMO_DATASET: TelemetryDataset = {
  mode: 'demo',
  clusterLabel: 'ENKHO Global Synaptic Mesh — Primary',
  activeClusterCount: 12,
  uptimePercent: 99.99,
  nodes: [
    {
      id: 'node-01',
      operatorName: 'Amara Nkosi',
      operatorEmail: 'amara.nkosi@enkho.example.com',
      roleTitle: 'Lead Autonomous Systems Architect',
      clusterRegion: 'jnb-core-01',
      status: 'active',
      statusLabel: 'Active',
      throughputRps: 48200,
      latencyMs: 0.42,
      tags: ['inference', 'verlet-core', 'primary'],
    },
    {
      id: 'node-02',
      operatorName: 'Lucas Lindqvist',
      operatorEmail: 'l.lindqvist@enkho.example.com',
      roleTitle: 'Staff WebGPU & Telemetry Engineer',
      clusterRegion: 'fra-edge-04',
      status: 'active',
      statusLabel: 'Active',
      throughputRps: 39150,
      latencyMs: 0.68,
      tags: ['webgl2', 'zero-copy'],
    },
    {
      id: 'node-03',
      operatorName: 'Mei-Ling Chen',
      operatorEmail: 'meiling.chen@enkho.example.com',
      roleTitle: 'Principal Neural Control Researcher',
      clusterRegion: 'sin-synapse-02',
      status: 'calibrating',
      statusLabel: 'Calibrating',
      throughputRps: 27400,
      latencyMs: 1.14,
      tags: ['multi-agent', 'rag-graph'],
    },
    {
      id: 'node-04',
      operatorName: 'Mateo Álvarez',
      operatorEmail: 'mateo.alvarez@enkho.example.com',
      roleTitle: 'Distributed Runtime Security Lead',
      clusterRegion: 'iad-enclave-09',
      status: 'active',
      statusLabel: 'Active',
      throughputRps: 51900,
      latencyMs: 0.39,
      tags: ['enclave', 'slsa-l4'],
    },
  ],
};

export const WORST_CASE_DATASET: TelemetryDataset = {
  mode: 'worst',
  clusterLabel:
    'Northwind-Industries-Global-Autonomous-Benachrichtigungseinstellungen-Cluster-v12 [Approved]',
  activeClusterCount: 1284,
  uptimePercent: 0.1 + 0.2 + 99.69, // Tests floating point precision formatting
  nodes: [
    {
      id: '9f8e7d6c-5b4a-4c3d-8e2f-1a0b9c8d7e6f',
      operatorName: 'Aleksandra Wiśniewska-Kowalczyk',
      operatorEmail: 'bartholomew.fitzgerald@northwind-industries-holdings.example.com',
      roleTitle: 'Senior Principal Product Design Engineer, Autonomous Platform Infrastructure & Telemetry',
      clusterRegion: 'eu-central-benachrichtigungseinstellungen-01',
      status: 'expired',
      statusLabel: 'Invitation expired 12 days ago',
      throughputRps: 12345678.9,
      latencyMs: 1284.000000001,
      avatarUrl: 'https://invalid.example.test/avatar-404-broken.png',
      tags: [
        'customer-feedback-from-enterprise-onboarding',
        'design',
        'frontend',
        'q4',
        'urgent',
        'needs-review',
        'telemetry',
        'compliance',
      ],
    },
    {
      id: 'node-short',
      operatorName: 'Jo',
      operatorEmail: 'a@b.co',
      roleTitle: undefined, // Missing optional field — must NOT render orphaned dash
      clusterRegion: 'jnb-1',
      status: 'active',
      statusLabel: 'Active',
      throughputRps: 1,
      latencyMs: 0,
      tags: [],
    },
    {
      id: 'node-diacritics-zwj',
      operatorName: '👩🏽‍💻 Đặng Thị Ngọc Hân',
      operatorEmail: 'first.last+billing-notifications@sub.department.region.example.co.uk',
      roleTitle: 'Paramètres de confidentialité et de sécurité — Spécialiste Principal',
      clusterRegion: 'ap-southeast-vn-03',
      status: 'calibrating',
      statusLabel: 'Synchronisation en cours',
      throughputRps: 1000000,
      latencyMs: 99.95,
      tags: ['vietnamese-diacritics', 'zwj-grapheme'],
    },
    {
      id: 'node-rtl-escape',
      operatorName: 'نور الهدى عبد الرحمن',
      operatorEmail: 'ops@mena-autonomous-grid.example.org',
      roleTitle: 'Telemetry Stream <script>alert(1)</script> &amp; **Literal Guard**',
      clusterRegion: 'me-central-01',
      status: 'invited',
      statusLabel: 'Pending Hardware Attestation',
      throughputRps: 0,
      latencyMs: 42.5,
      tags: ['rtl-bidirectional', 'escaping-verified'],
    },
    {
      id: 'node-suffix-cjk',
      operatorName: 'Christopher Alexander Montgomery III (王秀英)',
      operatorEmail: 'c.montgomery.iii@global-holdings-enterprise.example.com',
      roleTitle: '   ', // Whitespace-only optional role
      clusterRegion: 'us-east-va-99',
      status: 'active',
      statusLabel: 'Active',
      throughputRps: 98420,
      latencyMs: 0.84,
      tags: ['cjk', 'generational-suffix'],
    },
  ],
};

export const EMPTY_DATASET: TelemetryDataset = {
  mode: 'empty',
  clusterLabel: 'ENKHO Isolated Sandbox — Zero Active Nodes',
  activeClusterCount: 0,
  uptimePercent: 0,
  nodes: [],
};

export const ONE_DATASET: TelemetryDataset = {
  mode: 'one',
  clusterLabel: 'ENKHO Single-Tenant Edge Cell',
  activeClusterCount: 1,
  uptimePercent: 100,
  nodes: [DEMO_DATASET.nodes[0]],
};

export function buildHugeDataset(count = 1284): TelemetryDataset {
  const seeds = [
    ...DEMO_DATASET.nodes,
    ...WORST_CASE_DATASET.nodes,
  ];
  const nodes: TelemetryNodeRecord[] = new Array(count);
  for (let i = 0; i < count; i++) {
    const base = seeds[i % seeds.length];
    nodes[i] = {
      ...base,
      id: `mesh-node-${String(i + 1).padStart(4, '0')}`,
      clusterRegion: `${base.clusterRegion}#${String(i + 1).padStart(4, '0')}`,
      throughputRps: Math.round((base.throughputRps || 1200) + ((i * 7919) % 64000)),
      latencyMs: Number((((i * 37) % 420) / 100 + 0.24).toFixed(2)),
    };
  }
  return {
    mode: 'huge',
    clusterLabel: 'ENKHO Planetary Mesh — Unpaginated 1,284-Node Stress Stream',
    activeClusterCount: count,
    uptimePercent: 99.98,
    nodes,
  };
}
