document.addEventListener("DOMContentLoaded", () => {
    const navigation = document.querySelector(".navigation");

    if (!navigation) {
        return;
    }

    const role = sessionStorage.getItem("role");
    const token = sessionStorage.getItem("token");
    const isAuthenticated = Boolean(token && role);

    const links = [
        ["Главная", "index.html"],
        ["Номера", "rooms.html"],
        ["О нас", "about.html"]
    ];

    if (isAuthenticated && role === "USER") {
        links.push(["Корзина", "cart.html"]);
    }

    if (isAuthenticated && (role === "MANAGER" || role === "ADMIN")) {
        links.push(["Заказы", "manager.html"]);
    }

    if (isAuthenticated && role === "ADMIN") {
        links.push(["Администрирование", "admin.html"]);
    }

    if (isAuthenticated) {
        const logout = document.createElement("a");
        logout.href = "#";
        logout.textContent = "Выйти";
        logout.addEventListener("click", event => {
            event.preventDefault();
            sessionStorage.removeItem("token");
            sessionStorage.removeItem("role");
            window.location.href = "index.html";
        });
        links.push(["Выйти", null, logout]);
    } else {
        links.push(["Войти", "login.html"], ["Регистрация", "register.html"]);
    }

    navigation.replaceChildren();

    for (const [label, href, element] of links) {
        if (element) {
            navigation.appendChild(element);
            continue;
        }

        const link = document.createElement("a");
        link.href = href;
        link.textContent = label;
        navigation.appendChild(link);
    }
});
