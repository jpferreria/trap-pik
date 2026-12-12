import { describe, expect, it } from 'vitest';
import { CITY_LIST, DEFAULT_CITY, getCitySummary, loadCityById } from '../data/cities';
import { expandBboxForScope } from './osmParser';
import { buildRoadGraph } from './roadGraph';
import { TrafficSimulation } from './simulation';

describe('OSM Road Graphs (All 25 Countries, 75 Cities)', () => {
  it('builds valid road graphs with signals and portals for all 75 lazy-loaded cities (3 per country)', async () => {
    expect(CITY_LIST.length).toBe(75);
    for (const meta of CITY_LIST) {
      const city = await loadCityById(meta.id);
      const graph = buildRoadGraph(city);
      expect(graph.nodes.size).toBeGreaterThan(8);
      expect(graph.edges.size).toBeGreaterThan(8);
      expect(graph.signalNodeIds.length).toBeGreaterThan(0);
      expect(graph.portalNodeIds.length).toBeGreaterThan(1);
    }
  });

  it('sets left-hand drive for IN, UK, SG, JM, JP, ID, ZA, AU, ZW, NZ and right-hand drive for the rest', () => {
    expect(getCitySummary('ph-bgc').drivingSide).toBe('right');
    expect(getCitySummary('in-indiranagar').drivingSide).toBe('left');
    expect(getCitySummary('us-manhattan').drivingSide).toBe('right');
    expect(getCitySummary('cn-shanghai').drivingSide).toBe('right');
    expect(getCitySummary('ru-moscow').drivingSide).toBe('right');
    expect(getCitySummary('uk-soho').drivingSide).toBe('left');
    expect(getCitySummary('sg-cbd').drivingSide).toBe('left');
    expect(getCitySummary('jm-kingston').drivingSide).toBe('left');
    expect(getCitySummary('jp-ginza').drivingSide).toBe('left');
    expect(getCitySummary('kr-gangnam').drivingSide).toBe('right');
    expect(getCitySummary('id-jakarta').drivingSide).toBe('left');
    expect(getCitySummary('mx-cdmx').drivingSide).toBe('right');
    expect(getCitySummary('fr-paris').drivingSide).toBe('right');
    expect(getCitySummary('de-berlin').drivingSide).toBe('right');
    expect(getCitySummary('za-capetown').drivingSide).toBe('left');
    expect(getCitySummary('au-sydney').drivingSide).toBe('left');
    expect(getCitySummary('zw-harare').drivingSide).toBe('left');
    expect(getCitySummary('cl-santiago').drivingSide).toBe('right');
    expect(getCitySummary('br-saopaulo').drivingSide).toBe('right');
    expect(getCitySummary('co-bogota').drivingSide).toBe('right');
    expect(getCitySummary('td-ndjamena').drivingSide).toBe('right');
    expect(getCitySummary('ml-bamako').drivingSide).toBe('right');
    expect(getCitySummary('nz-auckland').drivingSide).toBe('left');
    expect(getCitySummary('es-madrid').drivingSide).toBe('right');
    expect(getCitySummary('se-stockholm').drivingSide).toBe('right');
  });
});

describe('TrafficSimulation Core Engine (Philippines Starter)', () => {
  it('spawns independent vehicles and advances traffic flow', () => {
    const sim = new TrafficSimulation(DEFAULT_CITY);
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
    const sim = new TrafficSimulation(DEFAULT_CITY);
    const firstSignalId = sim.graph.signalNodeIds[0];
    sim.setManualPhases(firstSignalId, 'green', 'green');

    const sig = sim.getSnapshot().signals.find((s) => s.nodeId === firstSignalId);
    expect(sig?.mode).toBe('manual');
    expect(sig?.phaseA).toBe('green');
    expect(sig?.phaseB).toBe('green');
    expect(sig?.isConflicting).toBe(true);
  });

  it('supports deploying and recalling traffic police officers', () => {
    const sim = new TrafficSimulation(DEFAULT_CITY);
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
    const sim = new TrafficSimulation(DEFAULT_CITY);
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

    sim.recallOfficer(o2.id);
    const afterRecall = sim.getSnapshot();
    expect(afterRecall.officers.find((o) => o.id === o1.id)?.assignedNodeId).not.toBeNull();
    expect(afterRecall.officers.find((o) => o.id === o2.id)?.assignedNodeId).toBeNull();
    expect(afterRecall.officers.find((o) => o.id === o3.id)?.assignedNodeId).not.toBeNull();
  });

  it('assigns country-specific traffic police names for each city', async () => {
    const checks: [string, string][] = [
      ['ph-bgc', 'Ofc. Reyes'],
      ['in-indiranagar', 'Ofc. Sharma'],
      ['us-manhattan', 'Ofc. Miller'],
      ['cn-shanghai', 'Ofc. Wang'],
      ['ru-moscow', 'Ofc. Ivanov'],
      ['uk-soho', 'PC Smith'],
      ['sg-cbd', 'Ofc. Tan'],
      ['jm-kingston', 'Cst. Brown'],
      ['jp-ginza', 'Ofc. Sato'],
      ['kr-gangnam', 'Ofc. Kim'],
      ['id-jakarta', 'Ofc. Pratama'],
      ['mx-cdmx', 'Ofc. Hernandez'],
      ['fr-paris', 'Ofc. Martin'],
      ['de-berlin', 'Ofc. Müller'],
      ['za-capetown', 'Ofc. Dlamini'],
      ['au-sydney', 'Ofc. Wilson'],
      ['zw-harare', 'Cst. Moyo'],
      ['cl-santiago', 'Ofc. González'],
      ['br-saopaulo', 'Ofc. Silva'],
      ['co-bogota', 'Ofc. Rodríguez'],
      ['td-ndjamena', 'Ofc. Mahamat'],
      ['ml-bamako', 'Ofc. Traoré'],
      ['nz-auckland', 'Cst. Smith'],
      ['es-madrid', 'Ofc. García'],
      ['se-stockholm', 'Ofc. Andersson'],
    ];
    for (const [id, expected] of checks) {
      const city = await loadCityById(id);
      expect(new TrafficSimulation(city).getSnapshot().officers[0].name).toBe(expected);
    }
  });

  it('exports and imports signal rules for SQLite persistence', () => {
    const sim = new TrafficSimulation(DEFAULT_CITY);
    const nodeId = sim.graph.signalNodeIds[0];
    sim.setSignalMode(nodeId, 'adaptive');
    sim.updateAdaptiveConfig(nodeId, { queueThreshold: 7 });

    const exported = sim.exportSignalRules();
    const sim2 = new TrafficSimulation(DEFAULT_CITY);
    sim2.importSignalRules(exported);

    const restored = sim2.getSnapshot().signals.find((s) => s.nodeId === nodeId);
    expect(restored?.mode).toBe('adaptive');
    expect(restored?.adaptiveConfig.queueThreshold).toBe(7);
  });

  it('generates crosswalks and lets regular pedestrians cross on All-Red scramble', () => {
    const sim = new TrafficSimulation(DEFAULT_CITY);
    expect(sim.graph.crosswalks.length).toBeGreaterThan(0);

    const ped = sim.trySpawnPedestrian('regular');
    expect(ped).not.toBeNull();
    expect(ped!.nodeId).not.toBeNull();

    sim.setManualPhases(ped!.nodeId!, 'red', 'red');
    sim.step(0.2);

    const updated = sim.getSnapshot().pedestrians.find((p) => p.id === ped!.id);
    expect(updated?.state).toBe('crossing');
  });

  it('spawns mid-block jaywalkers and supports toggling pedestrians off', () => {
    const sim = new TrafficSimulation(DEFAULT_CITY);
    const jw = sim.trySpawnPedestrian('jaywalker');
    expect(jw).not.toBeNull();
    expect(jw!.kind).toBe('jaywalker');

    for (let i = 0; i < 25; i++) sim.step(0.05);
    const active = sim.getSnapshot().pedestrians.find((p) => p.id === jw!.id);
    expect(active === undefined || active.state === 'crossing' || active.state === 'struck').toBe(true);

    sim.setPedestriansEnabled(false);
    const remainingActive = sim
      .getSnapshot()
      .pedestrians.filter((p) => p.state !== 'struck');
    expect(remainingActive.length).toBe(0);
  });

  it('expands city bbox and scales officers for 6–10 block expanded scope', () => {
    const [minLon, minLat, maxLon, maxLat] = DEFAULT_CITY.bbox;
    const expanded = expandBboxForScope(DEFAULT_CITY.bbox, 1.72);
    expect(expanded[2] - expanded[0]).toBeCloseTo((maxLon - minLon) * 1.72, 4);
    expect(expanded[3] - expanded[1]).toBeCloseTo((maxLat - minLat) * 1.72, 4);

    const stdSim = new TrafficSimulation(DEFAULT_CITY, 'standard');
    const expSim = new TrafficSimulation(DEFAULT_CITY, 'expanded');
    expect(stdSim.getSnapshot().officers.length).toBe(4);
    expect(expSim.getSnapshot().officers.length).toBe(6);
  });
});
