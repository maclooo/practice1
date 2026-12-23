const loginForm = document.querySelector("#login-form");

loginForm.addEventListener("submit", async (event) => {
    event.preventDefault();

    const email = document.querySelector("#email").value.trim();
    const password = document.querySelector("#password").value;
    const message = document.querySelector("#login-message");

    message.textContent = "";
    message.className = "form-message";

    try {
        const response = await fetch("/login", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ email, password })
        });

        const data = await response.json();
        if (!response.ok) throw new Error(data.error || "Ошибка авторизации");

        sessionStorage.setItem("token", data.token);
        sessionStorage.setItem("role", data.role);

        message.textContent = "Вы успешно авторизовались!";
        message.classList.add("success");

        if (data.role === "ADMIN") {
            window.location.href = "admin.html";
        } else if (data.role === "MANAGER") {
            window.location.href = "manager.html";
        } else {
            window.location.href = "rooms.html";
        }
    } catch (error) {
        message.textContent = error.message === "Failed to fetch"
            ? "Не удалось связаться с сервером."
            : error.message;
        message.classList.add("error");
    }
});