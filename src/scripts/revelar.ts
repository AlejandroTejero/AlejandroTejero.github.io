/** Añade .in a cada .obs la primera vez que aparece en pantalla. */
const io = new IntersectionObserver((entradas) => entradas.forEach((e) => {
  if (!e.isIntersecting) return;
  e.target.classList.add('in');
  io.unobserve(e.target);
}), { threshold: 0.2 });
document.querySelectorAll('.obs').forEach((e) => io.observe(e));
