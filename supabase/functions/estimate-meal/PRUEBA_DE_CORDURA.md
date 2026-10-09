# Prueba de cordura de `estimate-meal` (RFC-002 §6)

- **Fecha:** 2026-10-08
- **Modelo:** `gemini-3.5-flash-lite`, `temperature: 0`
- **Criterios:** error ≤ ±25 % en calorías por comida; dos llamadas iguales a menos de 10 % entre sí.

## Resultados

| # | Descripción enviada | Referencia (kcal / g prot.) | Estimado 1 | Estimado 2 | Error kcal | Error prot. | Dif. entre llamadas |
|---|---|---|---|---|---|---|---|
| 1 | 1 huevo cocido grande | 78 / 6,3 | 78 / 6,3 | 78 / 6,3 | 0,0 % | 0,0 % | 0,0 % |
| 2 | 1 banano mediano | 105 / 1,3 | 105 / 1,3 | 105 / 1,3 | 0,0 % | 0,0 % | 0,0 % |
| 3 | 1 taza de arroz blanco cocido | 205 / 4,3 | 205 / 4,2 | 205 / 4,2 | 0,0 % | -2,3 % | 0,0 % |
| 4 | 1 vaso (1 taza) de leche entera | 149 / 7,7 | 150 / 8,0 | 150 / 8,0 | +0,7 % | +3,9 % | 0,0 % |
| 5 | 100 g de pechuga de pollo a la plancha sin piel | 165 / 31 | 165 / 31 | 165 / 31 | 0,0 % | 0,0 % | 0,0 % |

**Veredicto:** las 5 comidas cumplen ambos criterios (error máximo en calorías 0,7 %; diferencia entre llamadas 0 %).

## Limitaciones

- **Las referencias no son etiquetas de producto.** Son valores de USDA FoodData Central recordados de memoria, sin cotejar contra la fuente en el momento de la prueba. Sirven para detectar sesgos grandes, no para auditar marcas.
- **La prueba es fácil.** Son alimentos simples y comunes, cuyos valores el modelo probablemente conoce de memoria. El resultado casi perfecto no garantiza la misma precisión en platos compuestos o caseros (bandeja paisa, sancocho, porciones ambiguas).
- **Consistencia en un plato compuesto**, medida aparte: «arroz (1 taza), fríjoles, carne asada mediana, jugo de mora» dio 790, 790 y 810 kcal en tres llamadas (2,5 % de dispersión).
- **Pendiente:** repetir con 2-3 platos compuestos cuyas calorías se conozcan (por ejemplo, pesados y calculados con etiqueta) cuando haya datos reales de las comidas de Juan.
