/* Pasos de una explicación con bifurcaciones.
 * Se guardan como una lista (la línea principal). Las alternativas a un paso van dentro de él, como listas de pasos:
 *   pasos: [inicio, a, b]   con   b.variantes = [[b2, c2], [b3]]   →  tras «a» se puede seguir con b, con b2 o con b3
 * Para trabajar se convierten en nodos { paso, padre, hijos, activo }: el primer hijo es la línea principal y «activo», el último visitado. */
(function () {
  const { el } = UI;

  function nodo(paso, padre = null) {
    const { variantes, ...p } = paso;
    return { paso: p, padre, hijos: [], activo: null };
  }
  function colgar(padre, pasos) {
    for (const p of pasos) {
      const n = nodo(p, padre);
      padre.hijos.push(n);
      (p.variantes || []).forEach(v => colgar(padre, v));
      padre = n;
    }
  }
  function desde(pasos) { const raiz = nodo(pasos[0]); colgar(raiz, pasos.slice(1)); return raiz; }

  /* De vuelta a la lista que se guarda */
  function aPasos(n) {
    const r = [];
    for (let x = n; x; x = x.hijos[0]) {
      const hermanos = x.padre && x.padre.hijos[0] === x ? x.padre.hijos.slice(1) : [];
      r.push(hermanos.length ? { ...x.paso, variantes: hermanos.map(aPasos) } : { ...x.paso });
    }
    return r;
  }

  /* Línea que pasa por un nodo: desde el inicio hasta él y, después, por donde se siguió la última vez */
  function linea(n) {
    const l = [];
    for (let x = n; x; x = x.padre) { l.unshift(x); if (x.padre) x.padre.activo = x; }
    for (let x = n.activo || n.hijos[0]; x; x = x.activo || x.hijos[0]) l.push(x);
    return l;
  }

  /* Pasos que cuelgan de un nodo, con todas sus alternativas */
  const cuenta = n => n.hijos.reduce((t, h) => t + 1 + cuenta(h), 0);
  const bifurcaciones = n => Math.max(0, n.hijos.length - 1) + n.hijos.reduce((t, h) => t + bifurcaciones(h), 0);
  function resumen(pasos) {
    const raiz = desde(pasos), n = cuenta(raiz), b = bifurcaciones(raiz);
    return `${n} ${n === 1 ? "paso" : "pasos"}${b ? ` · ${b} ${b === 1 ? "alternativa" : "alternativas"}` : ""}`;
  }

  /* Lista de pasos: cada alternativa, sangrada debajo del paso al que sustituye */
  function pintar(cont, raiz, actual, alElegir) {
    const fila = n => el("tr", {},
      el("td", { class: "num" }, n.paso.tipo === "jugada" || !n.padre ? "" : "•"),
      el("td", { class: "j" + (n === actual ? " actual" : ""), onclick: () => alElegir(n) }, n.padre ? n.paso.etiqueta : "Posición inicial"));
    const tabla = n => {
      const t = el("table");
      for (let x = n; x; x = x.hijos[0]) {
        t.append(fila(x));
        if (x.padre && x.padre.hijos[0] === x) x.padre.hijos.slice(1).forEach(h =>
          t.append(el("tr", { class: "rama" }, el("td", { class: "num", title: "Alternativa" }, "↳"), el("td", {}, tabla(h)))));
      }
      return t;
    };
    cont.replaceChildren(tabla(raiz));
    const act = cont.querySelector(".actual");
    if (act) UI.verEnLista(cont, act);
  }

  /* Donde el camino se divide, un botón por cada continuación. ▶ sigue por la marcada. */
  function pintarOpciones(cont, n, alElegir) {
    cont.hidden = n.hijos.length < 2;
    if (cont.hidden) { cont.replaceChildren(); return; }
    const sigue = n.activo || n.hijos[0];
    cont.replaceChildren(el("span", { class: "nota" }, "Seguir por:"),
      ...n.hijos.map(h => el("button", { class: "chip", "aria-pressed": String(h === sigue), onclick: () => alElegir(h) }, h.paso.etiqueta)));
  }

  window.Arbol = { nodo, desde, aPasos, linea, cuenta, bifurcaciones, resumen, pintar, pintarOpciones };
})();
