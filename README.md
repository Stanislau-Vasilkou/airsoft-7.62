# Getting Started with Create React App

This project was bootstrapped with [Create React App](https://github.com/facebook/create-react-app).

Инструкция по установке на Windows Server с Nginx: [WINDOWS_DEPLOYMENT.md](WINDOWS_DEPLOYMENT.md).

Для Netlify используйте ветку с `netlify.toml`: команда сборки — `npm run build`, каталог публикации — `build`. Netlify Function пересылает запросы `/site-proxy/` на `7-62.ru`; доступность зависит от ограничений Netlify и сайта-источника. В Google OAuth добавьте HTTPS-адрес Netlify в Authorized JavaScript origins. Доступ к приложению и прокси необходимо ограничить доверенным пользователям.

## Проверка цен перед загрузкой в Google Drive

Перед заменой файла приложение сравнивает исходную цену товара в RUB с ценой
в последней резервной копии Google Drive. По умолчанию предупреждение возникает
при падении на 50% или росте в 2 раза; пороги можно изменить в настройках.
Каждое обнаруженное изменение требуется подтвердить вручную. Резервная копия
не обязательно соответствует последней опубликованной цене.

Если резервная копия недоступна или для товара не удалось определить текущую
либо предыдущую цену, приложение сообщает количество непроверенных товаров и
позволяет продолжить загрузку. Проверка не оценивает рыночную стоимость и не
проверяет расчёт итоговой цены Excel. При изменении товаров или настроек после
проверки её необходимо повторить. Локальное скачивание Excel работает как прежде.

## История цен и локальный кэш

Список и полное содержимое загруженных резервных копий сохраняются в IndexedDB
браузера и используются повторно, в том числе после перезагрузки страницы.
Кэш относится к текущей авторизации Google и может занимать значительное место
на устройстве. После создания или изменения копии соответствующие данные
обновляются автоматически. Изменения, сделанные вне приложения, обнаруживаются
кнопкой «Обновить данные» в окне истории цен. Проверка цен перед выгрузкой
по-прежнему обращается непосредственно к Google Drive.

## Available Scripts

In the project directory, you can run:

### `npm start`

Runs the app in the development mode.\
Open [http://localhost:3000](http://localhost:3000) to view it in the browser.

The page will reload if you make edits.\
You will also see any lint errors in the console.

### `npm test`

Launches the test runner in the interactive watch mode.\
See the section about [running tests](https://facebook.github.io/create-react-app/docs/running-tests) for more information.

### `npm run build`

Builds the app for production to the `build` folder.\
It correctly bundles React in production mode and optimizes the build for the best performance.

The build is minified and the filenames include the hashes.\
Your app is ready to be deployed!

See the section about [deployment](https://facebook.github.io/create-react-app/docs/deployment) for more information.

### `npm run eject`

**Note: this is a one-way operation. Once you `eject`, you can’t go back!**

If you aren’t satisfied with the build tool and configuration choices, you can `eject` at any time. This command will remove the single build dependency from your project.

Instead, it will copy all the configuration files and the transitive dependencies (webpack, Babel, ESLint, etc) right into your project so you have full control over them. All of the commands except `eject` will still work, but they will point to the copied scripts so you can tweak them. At this point you’re on your own.

You don’t have to ever use `eject`. The curated feature set is suitable for small and middle deployments, and you shouldn’t feel obligated to use this feature. However we understand that this tool wouldn’t be useful if you couldn’t customize it when you are ready for it.

## Learn More

You can learn more in the [Create React App documentation](https://facebook.github.io/create-react-app/docs/getting-started).

To learn React, check out the [React documentation](https://reactjs.org/).
