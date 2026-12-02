# Múdra veža – Google Cast TV prijímač

Verejný **Custom Web Receiver** pre Google Cast (aplikácia 6087CE63, nezverejnená). Obsahuje iba TV obrazovku.

- Otázky, dabing, herný server a ostatné súkromné súbory sú v súkromnom repozitári.
- Herný server beží priamo v Android telefóne; TV dostáva len pohľad pre TV (bez možností odpovedí počas otázky).
- Žiadna centrálna databáza hráčov, prijímač nič neukladá.
- Kanál: `urn:x-cast:sk.fungotto.mudraveza` (JSON: telefón `hello` / `view` / `ping`, TV `ready` / `ack` / `pong`).
- Súbory sa generujú nástrojom `mobile/tools/cast-receiver-build.js` v súkromnom repozitári – needitovať ručne.
- Písmo Nunito: SIL Open Font License (`assets/fonts/OFL-Nunito.txt`).

Adresa prijímača: https://fungotto.github.io/mudra-veza-cast/
