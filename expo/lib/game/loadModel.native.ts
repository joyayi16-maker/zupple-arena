import { loadGLB } from "@/components/three";
import { MODELS } from "./models";

const cache = new Map<string, ReturnType<typeof loadGLB>>();

/** Model dibaca sekali lalu disimpan; `animate` selalu bekerja pada salinannya. */
export function loadModel(id: string) {
  let model = cache.get(id);
  if (!model) {
    model = loadGLB(MODELS[id]);
    cache.set(id, model);
    model.catch(() => cache.delete(id));
  }
  return model;
}
