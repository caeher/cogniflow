/** Opciones fijas del onboarding. Los temas se limitan al grafo de conceptos de ejemplo. */

export const topics = [
  { id: "descenso", title: "Descenso del gradiente", description: "Cómo aprende un modelo, paso a paso.", goal: "Comprender el descenso del gradiente" },
  { id: "derivadas", title: "Derivadas", description: "La pendiente en un punto exacto.", goal: "Entender qué es una derivada y para qué sirve" },
  { id: "funciones", title: "Funciones y pendiente", description: "Cómo cambia una cantidad con otra.", goal: "Entender las funciones y su pendiente" },
  { id: "perdida", title: "Función de pérdida", description: "Cómo se mide el error de un modelo.", goal: "Entender qué mide una función de pérdida" },
];

export const levels = [
  { value: "cero", label: "Empiezo desde cero", description: "No lo he estudiado o no lo recuerdo." },
  { value: "basico", label: "Tengo nociones", description: "Me suenan los términos, pero me cuesta aplicarlos." },
  { value: "intermedio", label: "Lo he practicado", description: "Resuelvo ejercicios sencillos por mi cuenta." },
  { value: "avanzado", label: "Lo domino", description: "Quiero repasar o llegar más lejos." },
];
