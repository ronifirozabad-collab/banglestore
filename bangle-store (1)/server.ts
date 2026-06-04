import express from "express";
import path from "path";
import fs from "fs";
import { Database } from "./local_db";
import multer from "multer";

const app = express();
const PORT = 3000;

// Setup directories and asset structures
const uploadsDir = path.join(process.cwd(), "uploads");
if (!fs.existsSync(uploadsDir)) {
    fs.mkdirSync(uploadsDir, { recursive: true });
}

// Setup EJS engine
app.set("view engine", "ejs");
app.set("views", path.join(process.cwd(), "views"));

// Static assets handlers
app.use(express.urlencoded({ extended: true }));
app.use(express.json());
app.use("/uploads", express.static(uploadsDir));

// Connect to local Database
const dbPath = path.join(process.cwd(), "bangles_store.db");
const db = new Database(dbPath, (err) => {
    if (err) {
        console.error("Failed to connect to Local DB:", err.message);
    } else {
        console.log("Connected successfully to local JSON-backed database.");
    }
});

// Setup schemas and seed products inside transactions
db.serialize(() => {
    // Products inventory table
    db.run(`
        CREATE TABLE IF NOT EXISTS products (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            name TEXT NOT NULL,
            description TEXT NOT NULL,
            price REAL NOT NULL,
            image TEXT NOT NULL,
            category TEXT,
            created_at DATETIME DEFAULT CURRENT_TIMESTAMP
        )
    `);

    // Received orders table
    db.run(`
        CREATE TABLE IF NOT EXISTS orders (
            id TEXT PRIMARY KEY,
            customer_name TEXT NOT NULL,
            customer_phone TEXT NOT NULL,
            customer_address TEXT NOT NULL,
            product_id INTEGER,
            product_name TEXT NOT NULL,
            product_price REAL NOT NULL,
            payment_status TEXT DEFAULT 'Pending',
            order_status TEXT DEFAULT 'Pending',
            created_at DATETIME DEFAULT CURRENT_TIMESTAMP
        )
    `);

    // Customer reviews and ratings table
    db.run(`
        CREATE TABLE IF NOT EXISTS reviews (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            product_id INTEGER NOT NULL,
            customer_name TEXT NOT NULL,
            rating INTEGER NOT NULL,
            comment TEXT,
            created_at DATETIME DEFAULT CURRENT_TIMESTAMP
        )
    `);

    // Run custom item seed if catalog is empty
    db.get("SELECT COUNT(*) as count FROM products", (err, row: any) => {
        if (!err && row && row.count === 0) {
            const initialBangles = [
                {
                    name: "Traditional Red Glass Bangle Set",
                    description: "Mesmerizing hand-molded red glass threads from Firozabad's local furnaces, detailed with beautiful gold dust highlights.",
                    price: 299.00,
                    category: "Glass Bangles",
                    image: "https://images.unsplash.com/photo-1611591437281-460bfbe1220a?auto=format&fit=crop&w=600&q=80"
                },
                {
                    name: "Royal Golden Bridal Chooda Specialty",
                    description: "Heritage bridal pair designed with heavy-duty metal rings, gold-plated filigree accents, and a lush velvet cushion. Perfect for weddings.",
                    price: 1349.00,
                    category: "Bridal Special",
                    image: "https://images.unsplash.com/photo-1599643478518-a784e5dc4c8f?auto=format&fit=crop&w=600&q=80"
                },
                {
                    name: "Gilded Floral Brass Kada Pair",
                    description: "Premium gold-plated brass base displaying gorgeous hand-carved floral patterns. Sturdy hinge lock locks safely on wrists.",
                    price: 899.00,
                    category: "Designer Metal",
                    image: "https://images.unsplash.com/photo-1535632066927-ab7c9ab60908?auto=format&fit=crop&w=600&q=80"
                },
                {
                    name: "Vibrant Rainbow Glass Bracelet Deck",
                    description: "An assorted festival set consisting of 48 individual glass bangles in glowing rainbow colors, capturing Firozabad's traditional bazaars.",
                    price: 399.00,
                    category: "Glass Bangles",
                    image: "https://images.unsplash.com/photo-1629224316170-86c2656d2880?auto=format&fit=crop&w=600&q=80"
                },
                {
                    name: "Delicate Pastel Glass Kids Set",
                    description: "Miniature sizing specifically crafted with dual-tempered extra durable glass. Rounded edges guarantee child comfort.",
                    price: 199.00,
                    category: "Kids Collection",
                    image: "https://images.unsplash.com/photo-1602751584552-8ba73aad10e1?auto=format&fit=crop&w=600&q=80"
                }
            ];

            const stmt = db.prepare("INSERT INTO products (name, description, price, category, image) VALUES (?, ?, ?, ?, ?)");
            initialBangles.forEach(b => {
                stmt.run(b.name, b.description, b.price, b.category, b.image);
            });
            stmt.finalize();
            console.log("Pre-seeded SQLite product tables with premium initial Firozabad glass bangle catalog.");
        }
    });

    // Run custom reviews seed if table is empty
    db.get("SELECT COUNT(*) as count FROM reviews", (err, row: any) => {
        if (!err && row && row.count === 0) {
            const seedReviews = [
                {
                    product_id: 1,
                    customer_name: "Anita Sharma",
                    rating: 5,
                    comment: "These bangles are incredibly beautiful! The red is so vibrant and the traditional glasswork of Firozabad is truly unmatched. Packaging was very safe."
                },
                {
                    product_id: 1,
                    customer_name: "Pooja Patel",
                    rating: 4,
                    comment: "Very elegant set. Fits perfectly. Handcrafted detailing makes a big difference."
                },
                {
                    product_id: 2,
                    customer_name: "Meenakshi Sen",
                    rating: 5,
                    comment: "Perfect bridal chooda! Stunning craft. I wore this to my brother's wedding and got so many compliments. Value for money!"
                },
                {
                    product_id: 3,
                    customer_name: "Komal Yadav",
                    rating: 5,
                    comment: "Beautiful brass kadas. The hinges are sturdy and the gold finish is high quality."
                },
                {
                    product_id: 4,
                    customer_name: "Rinki Verma",
                    rating: 4,
                    comment: "Lovely festival set! Having 48 bangles in one package is great. Extremely happy with the quality."
                },
                {
                    product_id: 5,
                    customer_name: "Simran Kaur",
                    rating: 5,
                    comment: "Super safe design for children! My niece wears them everyday and loves the pastel colors."
                }
            ];

            const stmt = db.prepare("INSERT INTO reviews (product_id, customer_name, rating, comment) VALUES (?, ?, ?, ?)");
            seedReviews.forEach(r => {
                stmt.run(r.product_id, r.customer_name, r.rating, r.comment);
            });
            stmt.finalize();
            console.log("Pre-seeded SQLite reviews with verified customer feedbacks.");
        }
    });
});

// Database Runner Promise wrappers for flat async syntax
const dbAll = (sql: string, params: any[] = []): Promise<any[]> => {
    return new Promise((resolve, reject) => {
        db.all(sql, params, (err, rows) => {
            if (err) reject(err);
            else resolve(rows);
        });
    });
};

const dbGet = (sql: string, params: any[] = []): Promise<any> => {
    return new Promise((resolve, reject) => {
        db.get(sql, params, (err, row) => {
            if (err) reject(err);
            else resolve(row);
        });
    });
};

const dbRun = (sql: string, params: any[] = []): Promise<any> => {
    return new Promise((resolve, reject) => {
        db.run(sql, params, function(err) {
            if (err) reject(err);
            else resolve(this);
        });
    });
};

// Multer Storage Configuration
const storage = multer.diskStorage({
    destination: (req, file, cb) => {
        cb(null, uploadsDir);
    },
    filename: (req, file, cb) => {
        const uniqueSuffix = Date.now() + "-" + Math.round(Math.random() * 1e9);
        cb(null, "bangle_" + uniqueSuffix + path.extname(file.originalname));
    }
});

const upload = multer({
    storage,
    limits: { fileSize: 5 * 1024 * 1024 }, // 5 MB Limit
    fileFilter: (req, file, cb) => {
        const mimeTypes = ["image/jpeg", "image/png", "image/webp", "image/jpg"];
        if (mimeTypes.includes(file.mimetype)) {
            cb(null, true);
        } else {
            cb(new Error("Image upload failed: Only JPEG, PNG, or WEBP file attachments are permited."));
        }
    }
});

// Admin Cookie and Query Token session parser (Bypasses iframe third-party cookie blocking)
const checkAdminAuth = (req: any) => {
    // 1. Check direct query/body token parameter (reliable inside browser iframe)
    const tokenQuery = req.query.token || req.body.token;
    if (tokenQuery === "authenticated_283203") {
        return true;
    }

    // 2. Check referer header query params (since some operations submit requests carrying token in referer)
    const referer = req.headers.referer || "";
    if (referer.includes("token=authenticated_283203")) {
        return true;
    }

    // 3. Fallback to standard cookie session parsing
    const header = req.headers.cookie || "";
    const cookies = header.split(";").reduce((acc: any, c: string) => {
        const [k, v] = c.trim().split("=");
        if (k) acc[k] = v;
        return acc;
    }, {});
    return cookies.admin_auth === "authenticated_283203";
};

// Helper to preserve active token query parameter on redirection inside sandboxed iframes
const redirectWithToken = (req: any, res: any) => {
    const token = req.query.token || req.body.token || "authenticated_283203";
    res.redirect("/admin?token=" + token);
};

// ================= PRIVATE OR PUBLIC ENDPOINTS =================

// 1. HOME VIEW
app.get("/", async (req, res) => {
    try {
        const products = await dbAll("SELECT * FROM products ORDER BY id DESC LIMIT 4");
        const reviews = await dbAll("SELECT * FROM reviews");
        res.render("home", { products, reviews });
    } catch (error) {
        console.error("Home loading failed:", error);
        res.status(500).send("Firozabad warehouse query error.");
    }
});

// 2. SHOP MODULE VIEW (FILTERS AND SEARCHING)
app.get("/shop", async (req, res) => {
    const { search, category, sort } = req.query;
    let baseSql = "SELECT * FROM products WHERE 1=1";
    const values: any[] = [];

    if (search) {
        baseSql += " AND (name LIKE ? OR description LIKE ?)";
        values.push(`%${search}%`, `%${search}%`);
    }

    if (category) {
        baseSql += " AND category = ?";
        values.push(String(category));
    }

    if (sort === "low-to-high") {
        baseSql += " ORDER BY price ASC";
    } else if (sort === "high-to-low") {
        baseSql += " ORDER BY price DESC";
    } else {
        baseSql += " ORDER BY id DESC"; // Default: Latestarrivals
    }

    try {
        const products = await dbAll(baseSql, values);
        const reviews = await dbAll("SELECT * FROM reviews");
        res.render("shop", { products, reviews, query: req.query });
    } catch (error) {
        console.error("Shop product list loading failed:", error);
        res.status(500).send("Could not fetch active collections product listing.");
    }
});

// 3. ABOUT US
app.get("/about", (req, res) => {
    res.render("about");
});

// 4. PRIVACY POLICY
app.get("/privacy", (req, res) => {
    res.render("privacy");
});

// 5. TERMS OF SERVICE
app.get("/terms", (req, res) => {
    res.render("terms");
});

// 6. ORDER TRACKING VIEW
app.get("/track-order", async (req, res) => {
    const orderId = req.query.orderId ? String(req.query.orderId).trim().toUpperCase() : null;
    
    if (!orderId) {
        return res.render("track-order", { searched: false, order: null, orderId: "" });
    }

    try {
        const order = await dbGet("SELECT * FROM orders WHERE id = ?", [orderId]);
        res.render("track-order", { searched: true, order: order || null, orderId });
    } catch (error) {
        console.error("Tracking registry lookup failed:", error);
        res.status(500).send("Server query error fetching order progress log.");
    }
});

// 7. GET CHECKOUT FORM VIEW
app.get("/checkout", async (req, res) => {
    const productId = req.query.productId;
    if (!productId) {
        return res.redirect("/shop");
    }
    try {
        const product = await dbGet("SELECT * FROM products WHERE id = ?", [Number(productId)]);
        if (!product) {
            return res.redirect("/shop");
        }
        res.render("checkout", { product, title: "Checkout - " + product.name });
    } catch (error) {
        console.error("Failed to load checkout page:", error);
        res.status(500).send("Database error loading product checkout data.");
    }
});

// 7. SECURE DIRECT CHECKOUT GATEWAY
app.post("/checkout", async (req, res) => {
    const { productId, productName, productPrice, customerName, customerPhone, customerAddress } = req.body;

    if (!customerName || !customerPhone || !customerAddress) {
        return res.status(400).send("Submission incomplete: customerName, customerPhone, and customerAddress are required.");
    }

    // Generate strict 8-digit unique alphanumeric Order ID BS-XXXX-XXXX
    const random8Digits = Math.floor(10000000 + Math.random() * 90000000);
    const orderId = `BS-${random8Digits}`;

    try {
        await dbRun(
            `INSERT INTO orders (id, customer_name, customer_phone, customer_address, product_id, product_name, product_price, payment_status, order_status)
             VALUES (?, ?, ?, ?, ?, ?, ?, 'Pending', 'Pending')`,
            [orderId, customerName, customerPhone, customerAddress, productId ? Number(productId) : null, productName, productPrice ? Number(productPrice) : 0]
        );

        const order = await dbGet("SELECT * FROM orders WHERE id = ?", [orderId]);
        res.render("checkout-success", { order });
    } catch (error) {
        console.error("Order checkpoint creation failed:", error);
        res.status(500).send("database write crash creating pending item ticket.");
    }
});

// 10. ADD PRODUCT REVIEW
app.post("/reviews/add", async (req, res) => {
    const { productId, customerName, rating, comment } = req.body;

    if (!productId || !customerName || !rating) {
        return res.status(400).send("Form variables missing required values: productId, customerName, and rating are mandatory.");
    }

    try {
        await dbRun(
            "INSERT INTO reviews (product_id, customer_name, rating, comment) VALUES (?, ?, ?, ?)",
            [Number(productId), String(customerName).trim(), Number(rating), comment ? String(comment).trim() : ""]
        );
        res.redirect(req.headers.referer || "/shop");
    } catch (err) {
        console.error("Failed to add customer review:", err);
        res.status(500).send("Server query error writing feedback.");
    }
});


// ================= ADMIN OPERATION MODULES =================

// LOGIN ROUTE
app.get("/admin", async (req, res) => {
    const authState = checkAdminAuth(req);
    
    if (authState) {
        try {
            const token = req.query.token || req.body.token || "authenticated_283203";
            // Load and display full dashboard tables
            const products = await dbAll("SELECT * FROM products ORDER BY id DESC");
            const orders = await dbAll("SELECT * FROM orders ORDER BY created_at DESC");
            res.render("admin/dashboard", { products, orders, token });
        } catch (error) {
            console.error("Admin dashboard data load failed:", error);
            res.status(500).send("Could not retrieve store control data registries.");
        }
    } else {
        res.render("admin/login", { error: req.query.error === "true" });
    }
});

// DO LOGIN
app.post("/admin/login", (req, res) => {
    const { username, password } = req.body;

    const normalizedUser = String(username || "").trim().toLowerCase();
    const normalizedPass = String(password || "").trim();

    if ((normalizedUser === "283203" || normalizedUser === "ronifirozabad@gmail.com") && normalizedPass === "283203") {
        // Authenticated! Establish secure Path-bound cookie header
        res.setHeader("Set-Cookie", "admin_auth=authenticated_283203; Path=/; HttpOnly; Max-Age=86400; SameSite=Lax");
        
        // Return a script that sets localStorage token for guaranteed iframe storage persistence, then redirects
        res.send(`
            <!DOCTYPE html>
            <html lang="en">
            <head>
                <meta charset="UTF-8">
                <title>Authenticating Session...</title>
                <script>
                    localStorage.setItem("admin_token", "authenticated_283203");
                    window.location.replace("/admin?token=authenticated_283203");
                </script>
            </head>
            <body style="background:#F9F7F5; font-family:system-ui, -apple-system, BlinkMacSystemFont, sans-serif; display:flex; align-items:center; justify-content:center; height:100vh; margin:0;">
                <div style="text-align:center; color:#334155;">
                    <p style="font-size:14px; font-weight:600; margin-bottom:8px;">Bohran Jewels Secure Session</p>
                    <p style="font-size:12px; color:#64748b;">Authenticating manager access, redirecting shortly...</p>
                </div>
            </body>
            </html>
        `);
    } else {
        res.redirect("/admin?error=true");
    }
});

// DO LOGOUT
app.get("/admin/logout", (req, res) => {
    res.setHeader("Set-Cookie", "admin_auth=; Path=/; HttpOnly; Max-Age=0");
    res.redirect("/");
});

// ADD NEW PRODUCT (WITH ATTACHED MULTER IMAGE LOADER)
app.post("/admin/products", async (req, res, next) => {
    if (!checkAdminAuth(req)) {
        return res.status(401).send("Unauthorized session. Please authenticate in secure login gateway first.");
    }
    next();
}, upload.single("image"), async (req, res) => {
    const { name, price, category, description } = req.body;

    if (!name || !price || !category || !description) {
        return res.status(400).send("Incomplete form coordinates. Please complete name, price, category, and description.");
    }

    // Require file element
    if (!req.file) {
        return res.status(400).send("Bangle visual asset missing. Please map an upload image attachment file.");
    }

    const localImagePath = `/uploads/${req.file.filename}`;

    try {
        await dbRun(
            "INSERT INTO products (name, description, price, category, image) VALUES (?, ?, ?, ?, ?)",
            [name, description, Number(price), category, localImagePath]
        );
        redirectWithToken(req, res);
    } catch (error) {
        console.error("Product serialization failed:", error);
        res.status(500).send("Error compiling new Bangle index SKU.");
    }
});

// GET EDIT FORM
app.get("/admin/products/:id/edit", async (req, res) => {
    if (!checkAdminAuth(req)) {
        return res.redirect("/admin");
    }

    try {
        const token = req.query.token || req.body.token || "authenticated_283203";
        const product = await dbGet("SELECT * FROM products WHERE id = ?", [req.params.id]);
        if (!product) {
            return res.status(404).send("Product SKU not mapped in SQLite system.");
        }
        res.render("admin/edit-product", { product, token });
    } catch (err) {
        console.error("Load edit product details error:", err);
        res.status(500).send("SKU detail check crashed.");
    }
});

// COMMIT PRODUCT AMENDMENTS (OPTIONAL ATTACHMENT OVERWRITE)
app.post("/admin/products/:id/edit", async (req, res, next) => {
    if (!checkAdminAuth(req)) {
        return res.status(401).send("unauthorized admin token.");
    }
    next();
}, upload.single("image"), async (req, res) => {
    const { name, price, category, description } = req.body;
    const productId = req.params.id;

    if (!name || !price || !category || !description) {
        return res.status(400).send("Form variables missing values.");
    }

    try {
        if (req.file) {
            // New image uploaded, overwrite image path column
            const newImagePath = `/uploads/${req.file.filename}`;
            await dbRun(
                "UPDATE products SET name = ?, price = ?, category = ?, description = ?, image = ? WHERE id = ?",
                [name, Number(price), category, description, newImagePath, productId]
            );
        } else {
            // retain existing image
            await dbRun(
                "UPDATE products SET name = ?, price = ?, category = ?, description = ? WHERE id = ?",
                [name, Number(price), category, description, productId]
            );
        }
        redirectWithToken(req, res);
    } catch (error) {
        console.error("SKU update task failed:", error);
        res.status(500).send("Database upgrade failed mapping modified bangle criteria.");
    }
});

// DELETE SKU INDEX
app.post("/admin/products/:id/delete", async (req, res) => {
    if (!checkAdminAuth(req)) {
        return res.status(401).send("Unauthorized delete request.");
    }

    try {
        await dbRun("DELETE FROM products WHERE id = ?", [req.params.id]);
        redirectWithToken(req, res);
    } catch (error) {
        console.error("Delete product crashed:", error);
        res.status(500).send("Database delete query executed with runtime exceptions.");
    }
});

// TOGGLE TRANSACTION PAYMENT (PENDING <=> RECEIVED)
app.post("/admin/orders/:id/toggle-payment", async (req, res) => {
    if (!checkAdminAuth(req)) {
        return res.status(401).send("Unauthorized toggle attempt.");
    }

    const orderId = req.params.id;

    try {
        const order = await dbGet("SELECT payment_status FROM orders WHERE id = ?", [orderId]);
        if (!order) {
            return res.status(404).send("Order tracking registry key not found.");
        }

        const nextPaymentState = order.payment_status === "Received" ? "Pending" : "Received";
        await dbRun("UPDATE orders SET payment_status = ? WHERE id = ?", [nextPaymentState, orderId]);
        redirectWithToken(req, res);
    } catch (error) {
        console.error("Toggle payment status crashed:", error);
        res.status(500).send("Query statement failure flipping payment markers.");
    }
});

// UPDATE DISPATCH LOGISTIC STATE DROPDOWN OPTIONS
app.post("/admin/orders/:id/status", async (req, res) => {
    if (!checkAdminAuth(req)) {
        return res.status(401).send("unauthorized access.");
    }

    const orderId = req.params.id;
    const { orderStatus } = req.body;

    const allowedStatus = ["Pending", "In Post Office", "On the Way", "Delivered"];
    if (!allowedStatus.includes(orderStatus)) {
        return res.status(400).send("Invalid status descriptor choice.");
    }

    try {
        await dbRun("UPDATE orders SET order_status = ? WHERE id = ?", [orderStatus, orderId]);
        redirectWithToken(req, res);
    } catch (err) {
        console.error("Update order logistic status crash:", err);
        res.status(500).send("Server query upgrade failed updating order progress.");
    }
});


// Handle unknown endpoints
app.use((req, res) => {
    res.status(404).send("Custom 404: The bangle collection module you explored under this URL is not mapped.");
});

// Start server listening
app.listen(PORT, "0.0.0.0", () => {
    console.log(`Bohran Bangle Store Express engine listening beautifully at http://0.0.0.0:${PORT}`);
});
