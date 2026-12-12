import { describe, expect, it } from 'vitest';
import { CITIES, getCityById } from '../data/cities';
import { buildRoadGraph } from './roadGraph';
import { TrafficSimulation } from './simulation';

describe('OSM Road Graphs (All 25 Countries, 75 Cities)', () => {
  it('builds valid road graphs with signals and portals for all 75 cities (3 per country)', () => {
    expect(CITIES.length).toBe(75);
    for (const city of CITIES) {
      const graph = buildRoadGraph(city);
      expect(graph.nodes.size).toBeGreaterThan(8);
      expect(graph.edges.size).toBeGreaterThan(8);
      expect(graph.signalNodeIds.length).toBeGreaterThan(0);
      expect(graph.portalNodeIds.length).toBeGreaterThan(1);
    }
  });

  it('sets left-hand drive for IN, UK, SG, JM, JP, ID, ZA, AU, ZW, NZ and right-hand drive for the rest', () => {
    expect(getCityById('ph-bgc').drivingSide).toBe('right');
    expect(getCityById('in-indiranagar').drivingSide).toBe('left');
    expect(getCityById('us-manhattan').drivingSide).toBe('right');
    expect(getCityById('cn-shanghai').drivingSide).toBe('right');
    expect(getCityById('ru-moscow').drivingSide).toBe('right');
    expect(getCityById('uk-soho').drivingSide).toBe('left');
    expect(getCityById('sg-cbd').drivingSide).toBe('left');
    expect(getCityById('jm-kingston').drivingSide).toBe('left');
    expect(getCityById('jp-ginza').drivingSide).toBe('left');
    expect(getCityById('kr-gangnam').drivingSide).toBe('right');
    expect(getCityById('id-jakarta').drivingSide).toBe('left');
    expect(getCityById('mx-cdmx').drivingSide).toBe('right');
    expect(getCityById('fr-paris').drivingSide).toBe('right');
    expect(getCityById('de-berlin').drivingSide).toBe('right');
    expect(getCityById('za-capetown').drivingSide).toBe('left');
    expect(getCityById('au-sydney').drivingSide).toBe('left');
    expect(getCityById('zw-harare').drivingSide).toBe('left');
    expect(getCityById('cl-santiago').drivingSide).toBe('right');
    expect(getCityById('br-saopaulo').drivingSide).toBe('right');
    expect(getCityById('co-bogota').drivingSide).toBe('right');
    expect(getCityById('td-ndjamena').drivingSide).toBe('right');
    expect(getCityById('ml-bamako').drivingSide).toBe('right');
    expect(getCityById('nz-auckland').drivingSide).toBe('left');
    expect(getCityById('es-madrid').drivingSide).toBe('right');
    expect(getCityById('se-stockholm').drivingSide).toBe('right');
  });
});

describe('TrafficSimulation Core Engine (Philippines Starter)', () => {
  it('spawns independent vehicles and advances traffic flow', () => {
    const sim = new TrafficSimulation(getCityById('ph-bgc'));
    const initialSnap = sim.getSnapshot();
    expect(initialSnap.vehicles.length).toBeGreaterThan(0);

    for (let i = 0; i < 400; i++) {
      sim.step(0.05);
    }

    const afterSnap = sim.getSnapshot();
    expect(afterSnap.stats.simTimeSec).toBeCloseTo(20, 1);
    expect(afterSnap.stats.activeVehicles).toBeGreaterThan(0);
  });

  it('allows conflicting green manual overrides and flags isConflicting', () => {
    const sim = new TrafficSimulation(getCityById('ph-bgc'));
    const firstSignalId = sim.graph.signalNodeIds[0];
    sim.setManualPhases(firstSignalId, 'green', 'green');

    const sig = sim.getSnapshot().signals.find((s) => s.nodeId === firstSignalId);
    expect(sig?.mode).toBe('manual');
    expect(sig?.phaseA).toBe('green');
    expect(sig?.phaseB).toBe('green');
    expect(sig?.isConflicting).toBe(true);
  });

  it('supports deploying and recalling traffic police officers', () => {
    const sim = new TrafficSimulation(getCityById('ph-bgc'));
    const firstSignalId = sim.graph.signalNodeIds[0];
    const officerId = sim.getSnapshot().officers[0].id;

    expect(sim.assignOfficerToNode(officerId, firstSignalId, 'A')).toBe(true);
    sim.step(0.1);

    const snap = sim.getSnapshot();
    const ofc = snap.officers.find((o) => o.id === officerId);
    const sig = snap.signals.find((s) => s.nodeId === firstSignalId);
    expect(ofc?.assignedNodeId).toBe(firstSignalId);
    expect(sig?.phaseA).toBe('green');
    expect(sig?.phaseB).toBe('red');

    sim.recallOfficer(officerId);
    expect(sim.getSnapshot().officers.find((o) => o.id === officerId)?.assignedNodeId).toBeNull();
  });

  it('independently auto-deploys and recalls multiple officers to distinct intersections', () => {
    const sim = new TrafficSimulation(getCityById('ph-bgc'));
    const [o1, o2, o3] = sim.getSnapshot().officers;

    const r1 = sim.autoDeployOfficer(o1.id);
    const r2 = sim.autoDeployOfficer(o2.id);
    const r3 = sim.autoDeployOfficer(o3.id);

    expect(r1).not.toBeNull();
    expect(r2).not.toBeNull();
    expect(r3).not.toBeNull();

    const snap = sim.getSnapshot();
    const assignedNodes = [o1.id, o2.id, o3.id].map(
      (id) => snap.officers.find((o) => o.id === id)?.assignedNodeId
    );
    expect(new Set(assignedNodes).size).toBe(3);

    // Recalling o2 leaves o1 and o3 deployed
    sim.recallOfficer(o2.id);
    const afterRecall = sim.getSnapshot();
    expect(afterRecall.officers.find((o) => o.id === o1.id)?.assignedNodeId).not.toBeNull();
    expect(afterRecall.officers.find((o) => o.id === o2.id)?.assignedNodeId).toBeNull();
    expect(afterRecall.officers.find((o) => o.id === o3.id)?.assignedNodeId).not.toBeNull();
  });

  it('assigns country-specific traffic police names for each city', () => {
    expect(new TrafficSimulation(getCityById('ph-bgc')).getSnapshot().officers[0].name).toBe('Ofc. Reyes');
    expect(new TrafficSimulation(getCityById('in-indiranagar')).getSnapshot().officers[0].name).toBe('Ofc. Sharma');
    expect(new TrafficSimulation(getCityById('us-manhattan')).getSnapshot().officers[0].name).toBe('Ofc. Miller');
    expect(new TrafficSimulation(getCityById('cn-shanghai')).getSnapshot().officers[0].name).toBe('Ofc. Wang');
    expect(new TrafficSimulation(getCityById('ru-moscow')).getSnapshot().officers[0].name).toBe('Ofc. Ivanov');
    expect(new TrafficSimulation(getCityById('uk-soho')).getSnapshot().officers[0].name).toBe('PC Smith');
    expect(new TrafficSimulation(getCityById('sg-cbd')).getSnapshot().officers[0].name).toBe('Ofc. Tan');
    expect(new TrafficSimulation(getCityById('jm-kingston')).getSnapshot().officers[0].name).toBe('Cst. Brown');
    expect(new TrafficSimulation(getCityById('jp-ginza')).getSnapshot().officers[0].name).toBe('Ofc. Sato');
    expect(new TrafficSimulation(getCityById('kr-gangnam')).getSnapshot().officers[0].name).toBe('Ofc. Kim');
    expect(new TrafficSimulation(getCityById('id-jakarta')).getSnapshot().officers[0].name).toBe('Ofc. Pratama');
    expect(new TrafficSimulation(getCityById('mx-cdmx')).getSnapshot().officers[0].name).toBe('Ofc. Hernandez');
    expect(new TrafficSimulation(getCityById('fr-paris')).getSnapshot().officers[0].name).toBe('Ofc. Martin');
    expect(new TrafficSimulation(getCityById('de-berlin')).getSnapshot().officers[0].name).toBe('Ofc. Müller');
    expect(new TrafficSimulation(getCityById('za-capetown')).getSnapshot().officers[0].name).toBe('Ofc. Dlamini');
    expect(new TrafficSimulation(getCityById('au-sydney')).getSnapshot().officers[0].name).toBe('Ofc. Wilson');
    expect(new TrafficSimulation(getCityById('zw-harare')).getSnapshot().officers[0].name).toBe('Cst. Moyo');
    expect(new TrafficSimulation(getCityById('cl-santiago')).getSnapshot().officers[0].name).toBe('Ofc. González');
    expect(new TrafficSimulation(getCityById('br-saopaulo')).getSnapshot().officers[0].name).toBe('Ofc. Silva');
    expect(new TrafficSimulation(getCityById('co-bogota')).getSnapshot().officers[0].name).toBe('Ofc. Rodríguez');
    expect(new TrafficSimulation(getCityById('td-ndjamena')).getSnapshot().officers[0].name).toBe('Ofc. Mahamat');
    expect(new TrafficSimulation(getCityById('ml-bamako')).getSnapshot().officers[0].name).toBe('Ofc. Traoré');
    expect(new TrafficSimulation(getCityById('nz-auckland')).getSnapshot().officers[0].name).toBe('Cst. Smith');
    expect(new TrafficSimulation(getCityById('es-madrid')).getSnapshot().officers[0].name).toBe('Ofc. García');
    expect(new TrafficSimulation(getCityById('se-stockholm')).getSnapshot().officers[0].name).toBe('Ofc. Andersson');
  });

  it('exports and imports signal rules for SQLite persistence', () => {
    const sim = new TrafficSimulation(getCityById('ph-bgc'));
    const nodeId = sim.graph.signalNodeIds[0];
    sim.setSignalMode(nodeId, 'adaptive');
    sim.updateAdaptiveConfig(nodeId, { queueThreshold: 7 });

    const exported = sim.exportSignalRules();
    const sim2 = new TrafficSimulation(getCityById('ph-bgc'));
    sim2.importSignalRules(exported);

    const restored = sim2.getSnapshot().signals.find((s) => s.nodeId === nodeId);
    expect(restored?.mode).toBe('adaptive');
    expect(restored?.adaptiveConfig.queueThreshold).toBe(7);
  });
});
