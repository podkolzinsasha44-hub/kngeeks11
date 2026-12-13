# Ресурсы и ограничения preview
|Ресурс|Источник и статус|
|---|---|
|world.json, snapshot из базового коммита|README указывает transfermarkt-datasets (CC0), Википедию, сайты лиг. Сохранить атрибуцию из README. Лицензия на таблицы не распространяется автоматически на фото. Отдельная проверка условий производной базы остаётся открытой.|
|Фото и эмблемы|Существующие URL Transfermarkt и лиг из format.ts и media.tsx. Только исходные сетевые ссылки, без нового зеркала или пакета. Для недоступных файлов используются Silhouette и DrawnBadge. Права на самостоятельное распространение не подтверждены.|
|Флаги|Существующий flagcdn.com, необязательный сетевой ресурс.|
|Локальный портрет extras.ts|Базовый CLAUDE.md сообщает о согласии. Независимая проверка не выполнена. Не расширять библиотеку без согласия.|
|Inter Variable и Oswald Variable|Fontsource из package-lock, SIL OFL, см. LICENSE в соответствующих пакетах.|
|Стадион, фигуры, мяч, материалы|Процедурный код проекта в src/ui/pitch и собственные модели Astra. Three.js 0.180, MIT.|
|Рамки и интерфейс|Код проекта из index.css, liquid.css, PlayerCard.tsx и новые стили arena.css. Оригинальные скриншоты интерфейса сторонних игр не включены.|

Не считать открытый URL доказательством лицензии. До стабильного релиза провести поисточниковую проверку. Внешние серверы при загрузке фотографий получают сетевой запрос. Сам отчёт benchmark никуда не отправляется.

## Astra Touch

В сборку входят оригинальные public/arena/astra.glb и public/arena/park.glb. Футболист создан в Blender на основе предоставленного пользователем визуального ориентира. Стадион экспортируется в Blender в фоновом режиме из scripts/astra-stadium.py. Текстуры формы формируются в игре из цветов, сокращений и номеров. Иллюстрация-ориентир и сторонние игровые ресурсы в эти модели не включены. Внешность игрока условная.

## Authored rig v2 (лаборатория, исключена из сборки)
The two GLB files in public/characters are explicitly CC0 1.0 in the upstream asset README. They are derived from MakeHuman/MPFB CC0 data, not EA or commercial game data. Pinned upstream commit and blob IDs are recorded in public/characters/SOURCE.md. No upstream source code is imported. The generated kit overlays and synthetic appearance variations are original project code.
