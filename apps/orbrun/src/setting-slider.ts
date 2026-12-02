export function updateSettingSlider(input: HTMLInputElement, text: string) {
  const min = Number(input.min)
  const range = Number(input.max) - min
  input.setAttribute('aria-valuetext', text)
  input.style.setProperty('--slider-position', String(range > 0 ? (input.valueAsNumber - min) / range : 0))
}
