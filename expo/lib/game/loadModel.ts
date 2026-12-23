import { Asset } from "expo-asset";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { MODELS } from "./models";

const cache = new Map<string, ReturnType<GLTFLoader["loadAsync"]>>();

/** Model diunduh sekali lalu disimpan; `animate` selalu bekerja pada salinannya. */
export function loadModel(id: string) {
  let model = cache.get(id);
  if (!model) {
    model = new GLTFLoader().loadAsync(Asset.fromModule(MODELS[id]).uri);
    cache.set(id, model);
    model.catch(() => cache.delete(id));
  }
  return model;
}
