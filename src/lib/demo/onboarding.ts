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

export const englishTopics = [
  { id: "descenso", title: "Gradient descent", description: "How a model learns, step by step.", goal: "Understand gradient descent" },
  { id: "derivadas", title: "Derivatives", description: "The slope at a specific point.", goal: "Understand what a derivative is and what it is for" },
  { id: "funciones", title: "Functions and slope", description: "How one quantity changes with another.", goal: "Understand functions and their slope" },
  { id: "perdida", title: "Loss function", description: "How a model's error is measured.", goal: "Understand what a loss function measures" },
];
export const englishLevels = [
  { value: "cero", label: "Starting from scratch", description: "I haven't studied it or don't remember it." },
  { value: "basico", label: "I know the basics", description: "The terms sound familiar, but I struggle to apply them." },
  { value: "intermedio", label: "I've practiced it", description: "I can solve simple exercises on my own." },
  { value: "avanzado", label: "I'm confident", description: "I want to review or go further." },
];
