"""Draw or edit a picture from reference pictures and an instruction, with FLUX.2 klein 4B or Qwen-Image-Edit-2511 (from studio/):

    ../.venv/bin/python scripts/edit_image.py <out_dir> <name> "<instruction>" --model klein|qwen [--image a.png --image b.png ...]
        [--size W H] [--seeds 1 2] [--steps 4]

Needs a running ComfyUI (npm run comfy) with the models in its models folder (both Apache 2.0):
- klein: diffusion_models/flux-2-klein-4b.safetensors, text_encoders/qwen_3_4b.safetensors, vae/flux2-vae.safetensors.
  Takes any number of --image (or none: text to image). Output size from --size (default: the first image's shape at about 1 MP).
- qwen: diffusion_models/qwen-image-edit-2511-Q4_K_M.gguf (ComfyUI-GGUF), text_encoders/qwen_2.5_vl_7b.safetensors,
  vae/qwen_image_vae.safetensors, loras/Qwen-Image-Edit-2511-Lightning-4steps-V1.0-bf16.safetensors. Takes 1 to 3 --image;
  the output has the first image's shape (about 1 MP). Name them in the instruction as "image 1", "image 2", "image 3".
Writes <out_dir>/<name>_<seed>.png and appends the seconds each took to <out_dir>/times.tsv.
"""
import argparse, pathlib, sys, time

sys.path.insert(0, str(pathlib.Path(__file__).parent))
import comfy  # noqa: E402

ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
ap.add_argument('out'); ap.add_argument('name'); ap.add_argument('prompt')
ap.add_argument('--model', required=True, choices=['klein', 'qwen'])
ap.add_argument('--image', action='append', default=[])
ap.add_argument('--size', nargs=2, type=int)
ap.add_argument('--seeds', nargs='+', type=int, default=[1])
ap.add_argument('--steps', type=int, default=4)
ap.add_argument('--tiled', action='store_true', help='decode in tiles (needed above about 2.5 MP on a Mac, where one VAE decode is too large for MPS)')
a = ap.parse_args()
if a.model == 'qwen' and not 1 <= len(a.image) <= 3:
    raise SystemExit('qwen takes 1 to 3 --image')

out = pathlib.Path(a.out); out.mkdir(parents=True, exist_ok=True)
names = [comfy.upload(p) for p in a.image]


def klein(seed):
    g = {
        'unet': {'class_type': 'UNETLoader', 'inputs': {'unet_name': 'flux-2-klein-4b.safetensors', 'weight_dtype': 'default'}},
        'clip': {'class_type': 'CLIPLoader', 'inputs': {'clip_name': 'qwen_3_4b.safetensors', 'type': 'flux2', 'device': 'default'}},
        'vae': {'class_type': 'VAELoader', 'inputs': {'vae_name': 'flux2-vae.safetensors'}},
        'pos': {'class_type': 'CLIPTextEncode', 'inputs': {'clip': ['clip', 0], 'text': a.prompt}},
        'neg': {'class_type': 'ConditioningZeroOut', 'inputs': {'conditioning': ['pos', 0]}},
    }
    pos, neg = ['pos', 0], ['neg', 0]
    for i, n in enumerate(names):
        g[f'load{i}'] = {'class_type': 'LoadImage', 'inputs': {'image': n}}
        g[f'scale{i}'] = {'class_type': 'ImageScaleToTotalPixels', 'inputs': {'image': [f'load{i}', 0], 'upscale_method': 'lanczos', 'megapixels': 1.0, 'resolution_steps': 16}}
        g[f'enc{i}'] = {'class_type': 'VAEEncode', 'inputs': {'pixels': [f'scale{i}', 0], 'vae': ['vae', 0]}}
        g[f'rp{i}'] = {'class_type': 'ReferenceLatent', 'inputs': {'conditioning': pos, 'latent': [f'enc{i}', 0]}}
        g[f'rn{i}'] = {'class_type': 'ReferenceLatent', 'inputs': {'conditioning': neg, 'latent': [f'enc{i}', 0]}}
        pos, neg = [f'rp{i}', 0], [f'rn{i}', 0]
    if a.size:
        w, h = a.size
        g['latent'] = {'class_type': 'EmptyFlux2LatentImage', 'inputs': {'width': w, 'height': h, 'batch_size': 1}}
        sched = {'width': w, 'height': h}
    elif names:
        g['dims'] = {'class_type': 'GetImageSize', 'inputs': {'image': ['scale0', 0]}}
        g['latent'] = {'class_type': 'EmptyFlux2LatentImage', 'inputs': {'width': ['dims', 0], 'height': ['dims', 1], 'batch_size': 1}}
        sched = {'width': ['dims', 0], 'height': ['dims', 1]}
    else:
        raise SystemExit('give --size for text to image')
    g.update({
        'sched': {'class_type': 'Flux2Scheduler', 'inputs': {'steps': a.steps, **sched}},
        'sampler': {'class_type': 'KSamplerSelect', 'inputs': {'sampler_name': 'euler'}},
        'noise': {'class_type': 'RandomNoise', 'inputs': {'noise_seed': seed}},
        'guider': {'class_type': 'CFGGuider', 'inputs': {'model': ['unet', 0], 'positive': pos, 'negative': neg, 'cfg': 1.0}},
        'run': {'class_type': 'SamplerCustomAdvanced', 'inputs': {'noise': ['noise', 0], 'guider': ['guider', 0], 'sampler': ['sampler', 0], 'sigmas': ['sched', 0], 'latent_image': ['latent', 0]}},
        'dec': ({'class_type': 'VAEDecodeTiled', 'inputs': {'samples': ['run', 0], 'vae': ['vae', 0], 'tile_size': 1024, 'overlap': 64, 'temporal_size': 64, 'temporal_overlap': 8}}
                if a.tiled else {'class_type': 'VAEDecode', 'inputs': {'samples': ['run', 0], 'vae': ['vae', 0]}}),
        'save': {'class_type': 'SaveImage', 'inputs': {'images': ['dec', 0], 'filename_prefix': 'edit-klein'}},
    })
    return g


def qwen(seed):
    g = {
        'unet': {'class_type': 'UnetLoaderGGUF', 'inputs': {'unet_name': 'qwen-image-edit-2511-Q4_K_M.gguf'}},
        'clip': {'class_type': 'CLIPLoader', 'inputs': {'clip_name': 'qwen_2.5_vl_7b.safetensors', 'type': 'qwen_image', 'device': 'default'}},
        'vae': {'class_type': 'VAELoader', 'inputs': {'vae_name': 'qwen_image_vae.safetensors'}},
        'shift': {'class_type': 'ModelSamplingAuraFlow', 'inputs': {'model': ['unet', 0], 'shift': 3.1}},
        'norm': {'class_type': 'CFGNorm', 'inputs': {'model': ['shift', 0], 'strength': 1.0}},
        'lora': {'class_type': 'LoraLoaderModelOnly', 'inputs': {'model': ['norm', 0], 'lora_name': 'Qwen-Image-Edit-2511-Lightning-4steps-V1.0-bf16.safetensors', 'strength_model': 1.0}},
    }
    imgs = {}
    for i, n in enumerate(names):
        g[f'load{i}'] = {'class_type': 'LoadImage', 'inputs': {'image': n}}
        imgs[f'image{i + 1}'] = [f'load{i}', 0]
    g['scale0'] = {'class_type': 'FluxKontextImageScale', 'inputs': {'image': ['load0', 0]}}
    imgs['image1'] = ['scale0', 0]
    for k, text in (('pos', a.prompt), ('neg', '')):
        g[k + 'enc'] = {'class_type': 'TextEncodeQwenImageEditPlus', 'inputs': {'clip': ['clip', 0], 'vae': ['vae', 0], 'prompt': text, **imgs}}
        g[k] = {'class_type': 'FluxKontextMultiReferenceLatentMethod', 'inputs': {'conditioning': [k + 'enc', 0], 'reference_latents_method': 'index_timestep_zero'}}
    if a.size:
        g['latent'] = {'class_type': 'EmptySD3LatentImage', 'inputs': {'width': a.size[0], 'height': a.size[1], 'batch_size': 1}}
    else:
        g['latent'] = {'class_type': 'VAEEncode', 'inputs': {'pixels': ['scale0', 0], 'vae': ['vae', 0]}}
    g.update({
        'run': {'class_type': 'KSampler', 'inputs': {'model': ['lora', 0], 'positive': ['pos', 0], 'negative': ['neg', 0], 'latent_image': ['latent', 0],
                'seed': seed, 'steps': a.steps, 'cfg': 1.0, 'sampler_name': 'euler', 'scheduler': 'simple', 'denoise': 1.0}},
        'dec': ({'class_type': 'VAEDecodeTiled', 'inputs': {'samples': ['run', 0], 'vae': ['vae', 0], 'tile_size': 1024, 'overlap': 64, 'temporal_size': 64, 'temporal_overlap': 8}}
                if a.tiled else {'class_type': 'VAEDecode', 'inputs': {'samples': ['run', 0], 'vae': ['vae', 0]}}),
        'save': {'class_type': 'SaveImage', 'inputs': {'images': ['dec', 0], 'filename_prefix': 'edit-qwen'}},
    })
    return g


build = klein if a.model == 'klein' else qwen
for s in a.seeds:
    t0 = time.time()
    png = comfy.run(build(s), 'save')
    dt = time.time() - t0
    p = out / f'{a.name}_{s}.png'
    p.write_bytes(png)
    with open(out / 'times.tsv', 'a') as f:
        f.write(f'{a.model}\t{a.name}\t{s}\t{dt:.1f}\n')
    print(f'{p}  {dt:.1f} s')
