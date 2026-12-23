const form = document.querySelector("#register-form");
const message = document.querySelector("#register-message");
const submitButton = form.querySelector("button");

form.addEventListener("submit", async event => {
    event.preventDefault();
    const fullName = document.querySelector("#full-name").value.trim();
    const email = document.querySelector("#email").value.trim();
    const password = document.querySelector("#password").value;

    submitButton.disabled = true;
    message.textContent = "";
    try {
        const response = await fetch("/register", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ fullName, email, password })
        });
        if (!response.ok) {
            const data = await response.json();
            message.textContent = data.error || "Не удалось создать аккаунт.";
            message.className = "form-message error";
            return;
        }
        form.reset();
        form.hidden = true;
        message.className = "form-message success";
        message.textContent = "Аккаунт создан. Войдите с указанной почтой и паролем.";
    } catch {
        message.className = "form-message error";
        message.textContent = "Не удалось получить ответ сервера. Попробуйте ещё раз.";
    } finally {
        submitButton.disabled = false;
    }
});
