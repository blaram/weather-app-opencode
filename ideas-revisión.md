# Revisión Weather CLI

- **Colores:** no hay ninguno; falta definir cyan (menú), amarillo (temp), verde/rojo (ok/error).
- **AGENTS.md:** dice que `index.ts` es stub, pero la app ya funciona — hay que actualizarlo.
- **Ciudades:** geocoding solo trae 1 resultado; nombres ambiguos pueden fallar.
- **Tests:** no existen; conviene al menos probar storage y las APIs con mocks.
- **Binario:** no esta compilado; y luego revisar que `./weather` guarde datos en `~/.config/weather-cli/`.
- **Escalabilidad:** ¿qué tan fácil será expandir con nuevas funcionalidades?
- **Carga:** ¿hay estado de carga en las tareas asíncronas?
- **Salida:** al salir sigue en la consola y debo hacer ctrl + c para volver al cursor de la terminal