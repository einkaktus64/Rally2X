import * as Rapier from '@dimforge/rapier3d-compat';
import { PHYSICS_DT } from '../core/loop';
import { heightAt, surfaceAt } from '../core/types';
import { stageSurfaceAt } from '../race/stage';
import type { InputState } from '../core/input';
import { createCarModelState, updateCarModel, DEFAULT_TUNING, MAX_CCD_SUBSTEPS, CAR_MASS } from './carModel';
import type { CarModelState, Tuning, WheelForces } from './carModel';

const CELL = 2; const GRID = 101; const ORIGIN = -100;

/** Trimesh terrain from heightAt (heightfield creation is unreliable in this build). */
export function buildTerrainMesh(): { vertices: Float32Array; indices: Uint32Array } {
  const vertices = new Float32Array(GRID * GRID * 3);
  for (let r = 0; r < GRID; r++) for (let c = 0; c < GRID; c++) {
    const i = (r * GRID + c) * 3;
    vertices[i] = ORIGIN + c * CELL; vertices[i + 1] = heightAt(ORIGIN + c * CELL, ORIGIN + r * CELL); vertices[i + 2] = ORIGIN + r * CELL;
  }
  const indices: number[] = [];
  for (let r = 0; r < GRID - 1; r++) for (let c = 0; c < GRID - 1; c++) {
    const a = r * GRID + c; const b = a + 1; const d = (r + 1) * GRID + c + 1; const cc = (r + 1) * GRID + c;
    indices.push(a, d, b, b, d, cc); // winding gives +Y normals
  }
  return { vertices, indices: new Uint32Array(indices) };
}

export interface CarSnapshot { pos: { x: number; y: number; z: number }; quat: { x: number; y: number; z: number; w: number }; speed: number; gear: number; rpm: number; surface: string; slipAngle: number; slide: boolean; suspension: number[]; wheelsInContact: boolean[]; }

export async function createRapierCar(): Promise<RapierCar> {
  await Rapier.init();
  return new RapierCar();
}

export class RapierCar {
  world: Rapier.World; controller: Rapier.DynamicRayCastVehicleController;
  model: CarModelState = createCarModelState(); tuning: Tuning = { ...DEFAULT_TUNING }; forces: WheelForces | null = null;
  stageMode = false;

  constructor() {
    this.world = new Rapier.World(new Rapier.Vector3(0, -9.81, 0));
    this.world.timestep = PHYSICS_DT;
    this.world.maxCcdSubsteps = MAX_CCD_SUBSTEPS;
    // Flat ground (top y=0) + bump ridges + jump platform. Trimesh raycasts are flaky in this build.
    this.world.createCollider(Rapier.ColliderDesc.cuboid(2500, 0.5, 2500).setTranslation(0, -0.5, 0));
    for (const bx of [2, 6, 10, 14, 18]) this.world.createCollider(Rapier.ColliderDesc.cuboid(1.5, 0.15, 6).setTranslation(bx, 0.15, 0));
    this.world.createCollider(Rapier.ColliderDesc.cuboid(4, 0.6, 6).setTranslation(36, 0.6, 0));
    this.world.step(); // prime broad-phase so the first raycast works
    const desc = Rapier.RigidBodyDesc.dynamic()
      .setTranslation(-70, 1.0, 0)
      .setCcdEnabled(true)
      .setLinearDamping(0.1).setAngularDamping(0.5)
      .setAdditionalMassProperties(CAR_MASS, new Rapier.Vector3(0, 0, 0), new Rapier.Vector3(600, 600, 600), new Rapier.Quaternion(0, 0, 0, 1));
    const chassis = this.world.createRigidBody(desc);
    this.world.createCollider(Rapier.ColliderDesc.cuboid(2.2, 0.5, 1.0), chassis);
    this.controller = new Rapier.DynamicRayCastVehicleController(chassis, this.world.broadPhase, this.world.narrowPhase, this.world.bodies, this.world.colliders);
    this.controller.indexUpAxis = 1; this.controller.setIndexForwardAxis = 0;
    const wheelPositions: Array<[number, number, number]> = [[2.0, 0, 1.0], [2.0, 0, -1.0], [-2.0, 0, 1.0], [-2.0, 0, -1.0]];
    for (const [wx, wy, wz] of wheelPositions) {
      this.controller.addWheel(new Rapier.Vector3(wx, wy, wz), new Rapier.Vector3(0, -1, 0), new Rapier.Vector3(0, 0, 1), 0.8, 0.35);
    }
    for (let i = 0; i < 4; i++) {
      this.controller.setWheelSuspensionStiffness(i, this.tuning.suspensionStiffness);
      this.controller.setWheelSuspensionCompression(i, 5); this.controller.setWheelSuspensionRelaxation(i, 5);
      this.controller.setWheelMaxSuspensionForce(i, 3000); this.controller.setWheelMaxSuspensionTravel(i, 0.6);
      this.controller.setWheelFrictionSlip(i, 1.5); this.controller.setWheelSideFrictionStiffness(i, 2.0);
    }
  }

  applyInput(input: InputState): void {
    const pos = this.controller.chassis().translation();
    const surface = this.stageMode ? stageSurfaceAt(pos.x, pos.z) : surfaceAt(pos.x, pos.z);
    const prevSpeed = this.controller.currentVehicleSpeed();
    const res = updateCarModel(this.model, input, surface, this.tuning, prevSpeed);
    this.model = res.state; this.forces = res.forces;
    for (let i = 0; i < 4; i++) {
      this.controller.setWheelEngineForce(i, res.forces.engineForce[i]);
      this.controller.setWheelBrake(i, res.forces.brake[i]);
      this.controller.setWheelFrictionSlip(i, res.forces.frictionSlip[i]);
      this.controller.setWheelSideFrictionStiffness(i, res.forces.sideFrictionStiffness[i]);
      this.controller.setWheelSuspensionStiffness(i, this.tuning.suspensionStiffness);
    }
    this.controller.setWheelSteering(0, res.forces.steeringAngle);
    this.controller.setWheelSteering(1, res.forces.steeringAngle);
    this.controller.setWheelSteering(2, 0); this.controller.setWheelSteering(3, 0);
  }

  step(input: InputState): void {
    this.applyInput(input);
    this.controller.updateVehicle(PHYSICS_DT);
    this.world.step();
  }

  reset(): void {
    this.stageMode = false;
    this.controller.chassis().setTranslation(new Rapier.Vector3(-70, 1.0, 0), true);
    this.controller.chassis().setRotation(new Rapier.Quaternion(0, 0, 0, 1), true);
    this.controller.chassis().setLinvel(new Rapier.Vector3(0, 0, 0), true);
    this.model = createCarModelState();
  }

  placeAt(x: number, z: number, heading: number): void {
    // Forward axis is +X; rotating about +Y by -heading gives direction (cos h, -sin h) -> use angle = -heading.
    const half = -heading / 2;
    this.controller.chassis().setTranslation(new Rapier.Vector3(x, 1.0, z), true);
    this.controller.chassis().setRotation(new Rapier.Quaternion(0, Math.sin(half), 0, Math.cos(half)), true);
    this.controller.chassis().setLinvel(new Rapier.Vector3(0, 0, 0), true);
    this.model = createCarModelState();
  }

  snapshot(): CarSnapshot {
    const t = this.controller.chassis().translation(); const r = this.controller.chassis().rotation();
    return {
      pos: { x: t.x, y: t.y, z: t.z }, quat: { x: r.x, y: r.y, z: r.z, w: r.w },
      speed: this.controller.currentVehicleSpeed(), gear: this.model.gear, rpm: this.model.rpm,
      surface: this.stageMode ? stageSurfaceAt(t.x, t.z) : surfaceAt(t.x, t.z), slipAngle: this.model.slipAngle, slide: this.model.slide,
      suspension: [0, 1, 2, 3].map((i) => this.controller.wheelSuspensionLength(i) ?? 0),
      wheelsInContact: [0, 1, 2, 3].map((i) => this.controller.wheelIsInContact(i)),
    };
  }
}


