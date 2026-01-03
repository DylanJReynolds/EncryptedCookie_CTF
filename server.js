const express = require("express");
const cookieParser = require("cookie-parser");
const serveIndex = require("serve-index");
const app = express();
const port = 9000;


app.use("/static", express.static("static"), serveIndex("static", { icons: true }));
app.use(express.urlencoded({ extended: false }));
app.use(cookieParser());

app.set("views", __dirname + "/views");
app.set("view engine", "pug");

if (!process.env.XOR_KEY) {
    console.error("ERROR: XOR_KEY environment variable missing.");
    process.exit(1);
}

if (!process.env.FLAG) {
    console.error("ERROR: FLAG environment variable missing.");
    process.exit(1);
}

const XOR_KEY = Buffer.from(process.env.XOR_KEY, "utf8");
const FLAG = process.env.FLAG;

// XOR Encryption Helpers

function repeatingXor(input, key) {
    const out = Buffer.alloc(input.length);
    for (let i = 0; i < input.length; i++) {
        out[i] = input[i] ^ key[i % key.length];
    }
    return out;
}

function encryptCookie(obj) {
    const json = JSON.stringify(obj);
    const buf = Buffer.from(json, "utf8");
    return repeatingXor(buf, XOR_KEY).toString("base64");
}

function decryptCookie(base64) {
    try {
        const buf = Buffer.from(base64, "base64");
        const dec = repeatingXor(buf, XOR_KEY);
        return JSON.parse(dec.toString("utf8"));
    } catch {
        return null;
    }
}

let users = {
    "admin@example.com": {
        password: "this_password_cannot_be_used",
        role: "admin"
    }
};

function authRequired(request, response, next) {
    const enc = request.cookies.enc;
    if (!enc) return response.redirect("/login");

    const session = decryptCookie(enc);
    if (!session || !session.email || !session.role) {
        return response.redirect("/login");
    }

    request.user = session;
    next();
}

app.get("/", authRequired, (request, response) => {
    response.render("index", {
        title: "Home",
        email: request.user.email,
        role: request.user.role
    });
});

app.get("/login", (request, response) => {
    response.render("login", {
        title: "Login",
        errorMessage: "",
        email: null,
        role: null
    });
});

app.post("/login", (request, response) => {
    const { email, password } = request.body;

    if (!users[email]) {
        return response.status(401).render("login", {
            title: "Login",
            errorMessage: "Invalid login."
        });
    }

    if (email === "admin@example.com") {
        return response.status(401).render("login", {
            title: "Login",
            errorMessage: "Invalid login."
        });
    }

    if (users[email].password !== password) {
        return response.status(401).render("login", {
            title: "Login",
            errorMessage: "Invalid login."
        });
    }

    const enc = encryptCookie({
        email,
        role: users[email].role
    });

    response.cookie("enc", enc, { httpOnly: false });
    response.redirect("/");
});

app.get("/register", (request, response) => {
    response.render("register", {
        title: "Register",
        errorMessage: "",
        email: null,
        role: null
    });
});

app.post("/register", (request, response) => {
    const { email, password } = request.body;

    if (users[email]) {
        return response.status(400).render("register", {
            title: "Register",
            errorMessage: "Account already exists."
        });
    }

    users[email] = {
        password,
        role: "user"
    };

    const enc = encryptCookie({
        email,
        role: "user"
    });

    response.cookie("enc", enc, { httpOnly: false });
    response.redirect("/");
});

app.get("/admin", authRequired, (request, response) => {
    if (request.user.role !== "admin") {
        return response.status(403).send("Forbidden.");
    }

    response.render("admin", {
        title: "Admin Dashboard",
        email: request.user.email,
        flag: FLAG
    });
});

app.get("/logout", (request, response) => {
    response.clearCookie("enc");
    response.redirect("/login");
});

app.listen(port, () => {
    console.log(`Server running at http://localhost:${port}`);
});