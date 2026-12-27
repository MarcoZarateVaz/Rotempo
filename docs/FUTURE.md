# Fase 4: cómo crecería Rotempo si la empresa lo aprueba

> Desde la 1.64 hay una versión pequeña de la opción **D**: los trabajos terminados pasan de los técnicos al líder por un servidor de la empresa. Está apagada hasta que alguien la activa ([SERVIDOR.md](SERVIDOR.md)). Lo demás de esta página sigue siendo solo documentación.

## Qué cambiaría

Hoy cada dispositivo es una isla: los datos viven en el navegador y solo viajan dentro del respaldo cifrado. Compartir información entre varias personas requiere tres piezas:

1. **Sincronización:** un servidor central que guarde una copia y la reparta entre dispositivos.
2. **Cuentas:** saber quién es cada persona, de preferencia con el inicio de sesión que la empresa ya usa (Microsoft 365 / Entra ID o Google Workspace).
3. **Roles:**
   - **Administrador:** catálogos, especificaciones de referencia, usuarios, reportes y borrado.
   - **Técnico:** sus trabajos, cronómetro, fichas, fotos y checklists. No borra datos de otros.
   - **Solo lectura:** jefes o calidad. Ven tableros y reportes y descargan Excel/PDF.

## Por qué la base actual lo facilita

- Todos los registros usan identificadores UUID y llevan `createdAt`, `updatedAt` y `deletedAt` (borrado lógico). Es lo que necesita una sincronización que combine cambios de varios dispositivos.
- La regla "gana el cambio más reciente" ya se usa al combinar respaldos.
- El acceso a datos pasa por repositorios (`src/data/repositories`), así que se puede agregar un repositorio remoto sin reescribir pantallas.
- El historial de cambios ya existe. Solo faltaría registrar quién hizo cada cambio.

## Opciones, de menor a mayor esfuerzo

Precios de referencia de diciembre de 2026, en dólares, antes de impuestos. Verifíquenlos con IT y con cada proveedor, porque cambian.

| Opción | Qué es | Costo aproximado | A favor | En contra |
|---|---|---|---|---|
| **A. Seguir con respaldos** (hoy) | Cada quien exporta e importa archivos `.rtbk` | 0 | Nada sale del dispositivo | Manual; no hay vista consolidada |
| **B. Carpeta compartida de la empresa** | El respaldo cifrado se guarda en OneDrive/SharePoint o Google Drive corporativo, y un administrador combina los archivos | Ya incluido en la licencia de la empresa | Usa servicios ya aprobados por IT | Sigue siendo manual; sin tiempo real |
| **C. Backend gestionado aprobado por IT** | Base de datos con autenticación y reglas por rol, por ejemplo Supabase (PostgreSQL) o Firebase, preferentemente con inicio de sesión corporativo | Supabase Pro desde unos 25 USD/mes por proyecto; Firebase con pago por uso (bajo para pocos usuarios) | Tiempo real, roles y reglas de seguridad en el servidor | Los datos salen del dispositivo: requiere aprobación de IT, revisión de privacidad, ubicación de los datos y contrato |
| **D. Servidor propio en la red de la empresa** | API pequeña (Node.js) con PostgreSQL en un servidor interno, accesible solo por la red o VPN | Hardware/VM existente más horas de TI para mantenerlo | Los datos no salen de la empresa | La empresa debe mantenerlo, respaldarlo y actualizarlo |
| **E. Plataforma corporativa** | Rehacer la parte compartida en herramientas que la empresa ya tiene (por ejemplo, Microsoft Power Apps con Dataverse) | Depende de las licencias de la empresa (Power Apps tiene costo por usuario) | Encaja con la seguridad corporativa existente | Implica rehacer la app; se pierde parte del funcionamiento sin internet |

**Recomendación:** empezar por **B**, que no requiere desarrollo. Si se necesita tiempo real, ir a **D** si IT prefiere que nada salga de la red, o a **C** con inicio de sesión corporativo si IT aprueba un proveedor externo.

## Cómo se haría (C o D)

1. Aprobación de IT: proveedor, ubicación de los datos, retención, quién administra, y si las fotos pueden salir del dispositivo.
2. Inicio de sesión corporativo (OAuth/OpenID Connect con Entra ID o Google). Rotempo nunca guardaría contraseñas.
3. Tablas equivalentes a las de hoy, agregando `ownerId` y `workshopId`. Reglas por rol en el servidor (por ejemplo, Row Level Security en PostgreSQL).
4. Sincronización sin conexión: la app sigue guardando primero en el dispositivo y envía cambios cuando hay conexión. Los conflictos se resuelven por `updatedAt`, como en los respaldos.
5. Fotos en almacenamiento de objetos con enlaces temporales. Subirlas sería opcional por rol, porque ocupan mucho.
6. Ajustar la CSP para permitir **solo** el dominio aprobado en `connect-src`.
7. Migración: cada usuario importa su respaldo actual a su cuenta.
8. Pruebas de seguridad, revisión de IT y piloto con 2 o 3 técnicos.

## Condiciones que deben cumplirse

- Autorización escrita de la empresa y de IT antes de mover datos fuera del dispositivo.
- Ningún dato real de clientes en pruebas: seguir usando datos ficticios.
- Datos cifrados en tránsito (HTTPS) y en reposo (lo ofrece el proveedor), con respaldos del servidor a cargo de IT.
- El modo Personal debe seguir siendo 100 % local.
