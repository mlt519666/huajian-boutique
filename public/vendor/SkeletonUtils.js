// Zero-dependency Three.js SkeletonUtils.clone for SkinnedMesh character instancing.
import { Skeleton } from '../three.module.min.js'

function parallelTraverse(a, b, callback) {
  callback(a, b)
  for (let i = 0; i < a.children.length; i++) {
    parallelTraverse(a.children[i], b.children[i], callback)
  }
}

export function cloneSkinnedHierarchy(source) {
  const sourceLookup = new Map()
  const cloneLookup = new Map()
  const clone = source.clone()

  parallelTraverse(source, clone, (sourceNode, clonedNode) => {
    sourceLookup.set(clonedNode, sourceNode)
    cloneLookup.set(sourceNode, clonedNode)
  })

  const skeletonMap = new Map()
  clone.traverse((node) => {
    if (!node.isSkinnedMesh) return
    const clonedMesh = node
    const sourceMesh = sourceLookup.get(node)
    let clonedSkeleton = skeletonMap.get(sourceMesh.skeleton)
    if (!clonedSkeleton) {
      const sourceBones = sourceMesh.skeleton.bones
      clonedSkeleton = sourceMesh.skeleton.clone()
      clonedSkeleton.bones = sourceBones.map((bone) => cloneLookup.get(bone))
      skeletonMap.set(sourceMesh.skeleton, clonedSkeleton)
    }
    clonedMesh.bindMatrix.copy(sourceMesh.bindMatrix)
    clonedMesh.bind(clonedSkeleton, clonedMesh.bindMatrix)
  })

  return clone
}

export function rebindSkeleton(skinnedMesh, boneMap) {
  if (!skinnedMesh?.isSkinnedMesh || !skinnedMesh.skeleton) return
  const bones = skinnedMesh.skeleton.bones.map((b) => boneMap.get(b.name) || b)
  const sk = new Skeleton(bones, skinnedMesh.skeleton.boneInverses.map((m) => m.clone()))
  skinnedMesh.bind(sk, skinnedMesh.bindMatrix)
}
