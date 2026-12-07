<script lang="ts">
  // Scans a pairing QR code with the camera (asked for only now). Uses the browser's built-in
  // BarcodeDetector; where that's missing, the caller offers typing it in instead.
  import { onDestroy, onMount } from "svelte";
  import { parsePairLink, type PairLink } from "../../core/pairlink";

  let { onScan, onCancel }: { onScan: (p: PairLink) => void; onCancel: () => void } = $props();
  let video = $state<HTMLVideoElement>();
  let error = $state("");
  let stream: MediaStream | null = null;
  let stopped = false;

  type Detector = { detect(v: HTMLVideoElement): Promise<{ rawValue: string }[]> };

  onMount(async () => {
    try {
      const Ctor = (window as unknown as { BarcodeDetector: new (o: object) => Detector }).BarcodeDetector;
      const detector = new Ctor({ formats: ["qr_code"] });
      stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" }, audio: false });
      if (!video) return;
      video.srcObject = stream;
      await video.play();
      const tick = async () => {
        if (stopped || !video) return;
        try {
          for (const c of await detector.detect(video)) {
            const p = parsePairLink(c.rawValue);
            if (p) return finish(() => onScan(p));
            error = "That QR code isn't a FluidNettest pairing code.";
          }
        } catch {
          /* frame not ready */
        }
        setTimeout(tick, 250);
      };
      void tick();
    } catch (e) {
      const denied = e instanceof DOMException && e.name === "NotAllowedError";
      error = denied ? "FluidNettest isn't allowed to use the camera. Allow it in your system settings, or type the code in." : "The camera couldn't start here. Type the code in instead.";
    }
  });

  function finish(then: () => void) {
    stopped = true;
    stream?.getTracks().forEach((t) => t.stop());
    then();
  }
  onDestroy(() => finish(() => {}));
</script>

<div class="scan">
  <!-- svelte-ignore a11y_media_has_caption -->
  <video bind:this={video} playsinline muted></video>
  <span class="frame" aria-hidden="true"></span>
  <span class="hint">Point at the code on the linked device</span>
</div>
{#if error}<p class="err" role="alert">{error}</p>{/if}
<button class="btn" onclick={() => finish(onCancel)}>Type it in instead</button>

<style>
  .scan { position: relative; width: 100%; max-width: 360px; aspect-ratio: 1; border-radius: 16px; overflow: hidden; background: #111; }
  video { width: 100%; height: 100%; object-fit: cover; }
  .frame { position: absolute; inset: 18%; border: 3px solid rgba(255, 255, 255, 0.85); border-radius: 20px; }
  .hint { position: absolute; left: 0; right: 0; bottom: 12px; color: #fff; text-align: center; font-size: 13px; }
  .err { color: var(--red); margin: 6px 0; }
</style>
