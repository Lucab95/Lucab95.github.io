# CP-VTON+ · Virtual Try-On in the Wild

**Put any garment on any person: an end-to-end inference pipeline around [CP-VTON+](https://github.com/minar09/cp-vton-plus), built as my technical assessment for Resleeve AI, where I then joined as Computer Vision Engineer.**

The pretrained CP-VTON+ model only works on its own curated dataset. This project makes it work on **new, in-the-wild photos**. It builds every input the model needs from a raw person image and a raw garment image.

## Pipeline

```
person.jpg ─┬─► OpenPose ───────► body keypoints ─┐
            ├─► Graphonomy ─────► human parsing ──┤
            │                                     ├─► GMM (geometric matching) ─► warped cloth
cloth.jpg ──┴─► cloth mask ───────────────────────┘                                   │
                                                                                       ▼
                                                              TOM (try-on module) ─► final image
```

1. **Pose estimation.** OpenPose extracts 18 body keypoints.
2. **Human parsing.** Graphonomy segments the person into body parts and clothing regions.
3. **Cloth masking.** A foreground mask is extracted for the garment.
4. **GMM.** A geometric matching module warps the garment with a thin-plate-spline transform to fit the body pose.
5. **TOM.** A try-on module blends the warped garment onto the person and keeps arms, hair and other occluders intact.

## Tech

`PyTorch` · `CP-VTON+` · `OpenPose` · `Graphonomy` · `OpenCV` · `Jupyter`

## Setup

The repo uses **Git LFS** for checkpoints:

```bash
git clone https://github.com/Lucab95/CPVTON_Resleeve.git
cd CPVTON_Resleeve
git lfs install && git lfs pull
pip install -r requirements.txt     # or: conda env create -f environment.yml
```

If the LFS download fails, the checkpoints, models and the `openpose_api` are mirrored [here](https://mega.nz/folder/h49ymDTb#ydJTDXkEv7J9cyy7Ye7Oeg).

## Try your own images

1. Put photos in `data/raw/image/` and garments in `data/raw/cloth/`.
2. Pair them in `data/test_wild_pairs.txt`:
   ```
   person_01.jpg  shirt_05.jpg
   person_02.jpg  shirt_02.jpg
   ```
3. Run:
   ```bash
   python test_extdata.py
   ```
   Results are written to `result/`.

<details>
<summary>All options</summary>

| Flag | Default | Description |
|---|---|---|
| `--gpu_ids` | `1` | GPUs to use |
| `--batch_size` | `4` | Batch size |
| `--dataroot` | `data` | Data folder |
| `--datamode` | `processed` | Where preprocessed inputs are written |
| `--stage` | `GMM` | GMM runs first; its output feeds TOM |
| `--fine_width` / `--fine_height` | `192` / `256` | Model input size |
| `--radius` | `5` | Gaussian kernel radius |
| `--grid_size` | `5` | TPS grid size |
| `--result_dir` | `result` | Output folder |
| `--checkpoint_GMM` | `checkpoints/GMM/gmm_final.pth` | GMM weights |
| `--checkpoint_TOM` | `checkpoints/TOM/tom_final.pth` | TOM weights |

</details>

## Notebooks

- `1.0-initial-test-pretrained`: sanity check on the original dataset
- `2.0-visualize_in_the_wild`: preprocessing outputs on new photos
- `3.0-visualize_results`: side-by-side try-on results

## Known issues

`openpose_api` was tested on Windows. On Linux or macOS, update the library paths in `openpose_api/keypoints_from_images.py` so they point to your OpenPose build.

## Credits

Built on [CP-VTON+](https://github.com/minar09/cp-vton-plus) (Minar et al., CVPRW 2020), [OpenPose](https://github.com/CMU-Perceptual-Computing-Lab/openpose) and [Graphonomy](https://github.com/Gaoyiminggithub/Graphonomy).
