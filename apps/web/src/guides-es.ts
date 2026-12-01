/** Spanish help text. Should be reviewed by a native Spanish speaker before wide release. */
import { GUIDES, type Guide, type ToolId } from './guides';
import type { UiLang } from './i18n';

type GuideText = Omit<Guide, 'id' | 'keywords'>;

export const GUIDES_ES: Record<ToolId, GuideText> = {
  publish: {
    tab: 'Publicar viviendas asequibles (guiado)',
    title: 'Publicar viviendas asequibles, paso a paso',
    oneLiner: 'La forma guiada de pasar de una hoja de cálculo de viviendas asequibles a una página de búsqueda en su sitio web, en cuatro pasos.',
    who: 'Autoridades de vivienda, organizaciones sin fines de lucro, CDCs y ciudades que publican viviendas asequibles disponibles.',
    steps: [
      'Agregue sus viviendas: suba su hoja de cálculo (Excel o CSV), empiece con la plantilla o agréguelas una por una.',
      'Corrija problemas: aplique las correcciones sugeridas con un clic o edite los valores en la misma página.',
      'Agregue los límites de ingreso de su área para que los residentes vean si podrían calificar (opcional).',
      'Publique: revise la vista previa de su página, descárguela y colóquela en su sitio web.',
    ],
    youGet: 'Una página de búsqueda terminada y revisada, y una copia corregida de su hoja de cálculo. Su avance se guarda en este navegador.',
  },
  finder: {
    tab: 'Publicar un buscador',
    title: 'Publicar un buscador de vivienda asequible',
    oneLiner: 'Convierta su hoja de cálculo de viviendas asequibles en una página de búsqueda para su sitio web, donde los residentes filtran por renta, recámaras, vales y accesibilidad, y ven si podrían calificar.',
    who: 'Autoridades de vivienda, organizaciones sin fines de lucro, CDCs y ciudades.',
    steps: [
      'Elija su archivo de viviendas, o haga clic en "Probar un ejemplo".',
      'Opcional: ingrese antes los límites de ingreso de su área (en la página Límites de ingreso).',
      'Agregue el nombre de su organización y un contacto, y revise la vista previa.',
      'Haga clic en "Descargar su página", súbala a su sitio web y enlácela o insértela.',
    ],
    youGet: 'Una sola página web que usted aloja. No necesita cuentas ni servidor y funciona en teléfonos. Lo que escriben los residentes se queda en su dispositivo.',
    words: [['Insertar (embed)', 'Mostrar una página web dentro de otra. Pegue el código en una página de su sitio.']],
  },
  income: {
    tab: 'Límites de ingreso',
    title: 'Límites de ingreso y de renta',
    oneLiner: 'Convierta los límites de ingreso de HUD de su área en tablas claras (ingreso por tamaño del hogar y renta máxima por tamaño de vivienda) y vea dónde queda un hogar.',
    who: 'Consejeros de vivienda, administradores de propiedades, trabajadores sociales y quien fije o revise rentas asequibles.',
    steps: [
      'Copie la fila del 50% (ingreso muy bajo) de la tabla de HUD para su área. Es todo lo que necesita.',
      'Vea los límites de ingreso al 30%, 50%, 60% y 80% del AMI y las rentas máximas de estudio a 4 recámaras.',
      'Ingrese el tamaño y el ingreso de un hogar para ver para qué viviendas podría calificar.',
      'Haga clic en "Guardar para el buscador" para que su buscador publicado haga la misma revisión.',
    ],
    youGet: 'Tablas listas para compartir (descargables) y una revisión rápida de elegibilidad. Son estimados; los programas pueden publicar sus propios límites.',
    words: [
      ['AMI', 'Ingreso medio del área: el ingreso del punto medio en su área, por tamaño del hogar, fijado cada año por HUD.'],
      ['Asignación para servicios', 'Un monto para los servicios que paga el inquilino, que se resta de la renta máxima.'],
    ],
  },
  costs: {
    tab: 'Calculadora de costo mensual',
    title: 'Calculadora de costo mensual',
    oneLiner: 'Vea cuánto cuesta realmente una vivienda cada mes (renta o hipoteca más servicios, impuestos y cuotas) y si cabe en el ingreso del hogar.',
    who: 'Inquilinos, compradores de primera vivienda, consejeros de vivienda y trabajadores sociales.',
    steps: [
      'Elija Rentar o Comprar.',
      'Ingrese la renta o el precio, los servicios y la cuota de la asociación. Para comprar, agregue impuestos y seguro.',
      'Ingrese el ingreso anual del hogar antes de impuestos.',
      'Lea el resultado: menos del 30% del ingreso es la guía común de "asequible".',
    ],
    youGet: 'El total mensual, qué parte del ingreso representa y lo máximo que el hogar puede pagar quedándose en el 30%. Puede imprimirlo o compartir un enlace.',
    words: [['Carga de costo', 'Pagar más del 30% del ingreso en vivienda. Más del 50% es "carga de costo severa".']],
  },
  affordable: {
    tab: 'Kit de vivienda asequible',
    title: 'Kit de vivienda asequible',
    oneLiner: 'Publique viviendas con ingresos restringidos o subsidiadas en un formato estándar que sitios web, MLS y socios puedan usar.',
    who: 'Autoridades de vivienda, desarrolladores y administradores de vivienda asequible, organizaciones sin fines de lucro, CDCs y consejeros.',
    steps: [
      'Para una vivienda, abra "Escribir un anuncio" con la opción de vivienda asequible activada.',
      'Para muchas, descargue la plantilla (Excel o CSV), llénela y súbala a "Revisar un archivo".',
      'Corrija lo marcado, como un límite de ingreso faltante o una asequibilidad que termina pronto.',
      'Comparta el archivo terminado o publíquelo con un buscador.',
    ],
    youGet: 'Datos de vivienda asequible limpios y consistentes, con revisiones de límites de ingreso, vales y fechas de asequibilidad.',
    words: [
      ['AMI', 'Ingreso medio del área, fijado cada año por HUD. "60% AMI" significa que un hogar puede ganar hasta el 60% de ese monto.'],
      ['Vale de vivienda', 'Ayuda federal para la renta (conocida como Sección 8). El hogar paga cerca del 30% de su ingreso y el vale paga el resto, hasta un límite.'],
      ['LIHTC', 'Crédito fiscal para vivienda de bajos ingresos: el mayor programa federal para construir renta asequible.'],
    ],
  },
  listing: {
    tab: 'Escribir un anuncio',
    title: 'Escribir un anuncio',
    oneLiner: 'Llene un anuncio de propiedad paso a paso, con las opciones correctas en cada casilla, y vea qué falta.',
    who: 'Agentes, asistentes y nuevos licenciatarios.',
    steps: [
      'Elija el tipo de propiedad. El formulario solo muestra las casillas que aplican.',
      'Llene primero los datos clave: precio, dirección, recámaras, baños, tamaño y descripción.',
      'Vea la puntuación a la derecha: le dice qué falta y marca errores mientras escribe.',
      'Su avance se guarda en este navegador. Haga clic en "Descargar anuncio" para guardar una copia.',
    ],
    youGet: 'Un anuncio completo y sin errores en el formato estándar de los MLS, más una revisión de Vivienda Justa de la descripción.',
    example: '¿No sabe por dónde empezar? Haga clic en "Probar un ejemplo".',
  },
  'fair-housing': {
    tab: 'Revisión de Vivienda Justa',
    title: 'Revisión de Vivienda Justa',
    oneLiner: 'Pegue la descripción de un anuncio y vea las palabras que podrían sugerir que prefiere, o excluye, a cierto tipo de personas.',
    who: 'Cualquiera que escriba anuncios, descripciones o publicaciones sobre una vivienda.',
    steps: [
      'Pegue su descripción, anuncio o publicación en el cuadro.',
      'Lea las palabras resaltadas. Rojo significa "probable problema". Amarillo significa "revisar".',
      'Use la sugerencia junto a cada una. Describa la vivienda, no a quién debería vivir ahí.',
    ],
    youGet: 'Una copia resaltada de su texto, el motivo de cada alerta y una sugerencia para corregirla.',
    example: 'Ejemplo: "Solo adultos, perfecto para una pareja" se marca. "Dos recámaras con patio tranquilo" no.',
    words: [
      ['Ley de Vivienda Justa', 'Ley de EE. UU. que prohíbe discriminar en vivienda por raza, color, religión, sexo, discapacidad, estado familiar u origen nacional.'],
      ['Direccionamiento (steering)', 'Empujar a compradores hacia o lejos de un vecindario según quién vive ahí.'],
    ],
  },
  study: {
    tab: 'Práctica',
    title: 'Cuestionario de práctica',
    oneLiner: 'Preguntas rápidas de opción múltiple para aprender los nombres estándar de la información de un anuncio.',
    who: 'Agentes nuevos y personal de MLS en capacitación.',
    steps: ['Elija los temas o deje los predeterminados.', 'Responda cada pregunta; verá al instante si acertó y por qué.', 'Haga clic en "Nuevo cuestionario" para otras preguntas.'],
    youGet: 'Práctica con retroalimentación inmediata. No es un examen oficial.',
  },
  validate: {
    tab: 'Revisar un archivo',
    title: 'Revisar un archivo de viviendas',
    oneLiner: 'Suba una hoja de cálculo de viviendas, encuentre errores y corríjalos aquí mismo antes de que causen problemas.',
    who: 'Personal de MLS, administradores de oficina y quien envíe datos de viviendas a otro sistema.',
    steps: [
      'Arrastre su archivo (Excel, CSV o JSON) o haga clic en "Probar un ejemplo".',
      'Haga clic en "Aplicar correcciones seguras" o corrija cada valor en la tabla.',
      'Descargue el archivo corregido en Excel, CSV o JSON.',
    ],
    youGet: 'Una lista de problemas con su solución, correcciones con un clic y una puntuación de 0 a 100 por vivienda. Su archivo nunca sale de su computadora.',
    words: [
      ['Debe corregirse / Conviene corregir / Aviso', '"Debe corregirse" probablemente romperá la importación. "Conviene corregir" suele funcionar pero puede causar problemas. "Aviso" es solo informativo.'],
    ],
  },
  map: {
    tab: 'Emparejar columnas',
    title: 'Emparejar mis columnas',
    oneLiner: 'Su hoja dice "Beds" y "Zip"; el estándar dice "BedroomsTotal" y "PostalCode". Esta herramienta las empareja por usted.',
    who: 'Quien mueva viviendas de un sistema a otro.',
    steps: ['Suba una exportación (Excel o CSV) o haga clic en "Probar un ejemplo".', 'Revise cada emparejamiento sugerido y cambie los que no sean correctos.', 'Descargue el archivo convertido.'],
    youGet: 'Una copia de sus datos con nombres de columna estándar, más un archivo de emparejamiento para reutilizar.',
  },
  explore: {
    tab: 'Buscar un campo',
    title: 'Buscar un campo',
    oneLiner: 'Un diccionario de cada dato de un anuncio: qué significa, qué formato lleva y qué opciones se permiten.',
    who: 'Quien vea el nombre de un campo y quiera saber qué es.',
    steps: ['Elija una categoría a la izquierda ("Property" son viviendas).', 'Escriba en el buscador, por ejemplo "bedroom".', 'Haga clic en un campo para ver su definición y opciones (en español cuando existe traducción).'],
    youGet: 'Definiciones claras para compartir.',
  },
  changes: {
    tab: 'Qué cambió',
    title: 'Qué cambió en el estándar',
    oneLiner: 'Vea qué campos y opciones se agregaron o cambiaron en la última versión del estándar, y cuándo.',
    who: 'Personal de MLS y equipos técnicos.',
    steps: ['Filtre por categoría o año.', 'Lea la lista de cambios.', 'Haga clic en "Exportar CSV" para compartirla.'],
    youGet: 'Una lista de cambios filtrable para su equipo.',
  },
  mock: {
    tab: 'Datos de ejemplo',
    title: 'Crear datos de ejemplo',
    oneLiner: 'Cree viviendas, agentes y oficinas realistas pero completamente ficticios para pruebas y capacitación.',
    who: 'Desarrolladores y capacitadores.',
    steps: ['Elija qué crear y cuántos.', 'Haga clic en "Generar".', 'Descargue en Excel, CSV o JSON.'],
    youGet: 'Un archivo de registros ficticios con formato correcto.',
  },
  codegen: {
    tab: 'Código para desarrolladores',
    title: 'Código para desarrolladores',
    oneLiner: 'Genere código y definiciones de base de datos que coinciden con el estándar.',
    who: 'Desarrolladores de software. Si no lo es, puede omitir esta herramienta.',
    steps: ['Elija un formato de salida.', 'Marque las categorías que necesita.', 'Copie o descargue el resultado.'],
    youGet: 'Código que coincide exactamente con el estándar.',
  },
};

/** The guide in the interface language. */
export function guideFor(id: ToolId, ui: UiLang): Guide {
  const en = GUIDES[id];
  return ui === 'es' ? { ...en, ...GUIDES_ES[id] } : en;
}

export const AUDIENCES_ES: Record<string, { title: string; blurb: string }> = {
  'Writing or reviewing a listing': { title: 'Escribir o revisar un anuncio', blurb: 'Para agentes, corredores, asistentes y quien escriba anuncios de propiedades.' },
  'Affordable housing and community development': {
    title: 'Vivienda asequible y desarrollo comunitario',
    blurb: 'Para autoridades de vivienda, organizaciones sin fines de lucro, CDCs, bancos de tierra y consejeros de vivienda.',
  },
  'Cleaning up a spreadsheet of listings': { title: 'Limpiar una hoja de cálculo de viviendas', blurb: 'Para personal de MLS, administradores y quien mueva datos entre sistemas.' },
  'Building software': { title: 'Desarrollar software', blurb: 'Para desarrolladores y equipos técnicos.' },
};

export const GLOSSARY_ES: Array<[string, string]> = [
  ['Diccionario de Datos RESO', 'El reglamento compartido de cómo los sistemas inmobiliarios nombran y dan formato a la información de los anuncios.'],
  ['MLS', 'Servicio de Listado Múltiple: la base de datos que usan los agentes para compartir viviendas en venta.'],
  ['Campo', 'Un dato de un anuncio, como el precio o el número de recámaras.'],
  ['Valores permitidos', 'Las opciones aprobadas de un campo, como "Active" o "Pending" para el estado del anuncio.'],
  ['AMI', 'Ingreso medio del área, fijado cada año por HUD.'],
  ['Excel / CSV', 'Archivos de hoja de cálculo. Puede subir cualquiera de los dos.'],
  ['Datos de ejemplo', 'Registros inventados para práctica y pruebas. No son personas ni viviendas reales.'],
];
