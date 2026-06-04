import fs from "fs";
import path from "path";

interface Product {
    id: number;
    name: string;
    description: string;
    price: number;
    image: string;
    category: string;
    created_at: string;
}

interface Order {
    id: string;
    customer_name: string;
    customer_phone: string;
    customer_address: string;
    product_id: number | null;
    product_name: string;
    product_price: number;
    payment_status: string;
    order_status: string;
    created_at: string;
}

interface Review {
    id: number;
    product_id: number;
    customer_name: string;
    rating: number;
    comment: string;
    created_at: string;
}

class Statement {
    private query: string;
    private db: Database;

    constructor(query: string, db: Database) {
        this.query = query;
        this.db = db;
    }

    run(...params: any[]) {
        this.db.run(this.query, params);
        return this;
    }

    finalize(callback?: (err: Error | null) => void) {
        if (callback) callback(null);
    }
}

export class Database {
    private productsPath: string;
    private ordersPath: string;
    private reviewsPath: string;
    private products: Product[] = [];
    private orders: Order[] = [];
    private reviews: Review[] = [];

    constructor(dbPath: string, callback?: (err: Error | null) => void) {
        const dir = path.dirname(dbPath);
        this.productsPath = path.join(dir, "products_db.json");
        this.ordersPath = path.join(dir, "orders_db.json");
        this.reviewsPath = path.join(dir, "reviews_db.json");

        this.load();

        if (callback) {
            process.nextTick(() => callback(null));
        }
    }

    private load() {
        try {
            if (fs.existsSync(this.productsPath)) {
                this.products = JSON.parse(fs.readFileSync(this.productsPath, "utf-8"));
            } else {
                this.products = [];
                this.saveProducts();
            }
        } catch (e) {
            console.error("Error loading products db:", e);
            this.products = [];
        }

        try {
            if (fs.existsSync(this.ordersPath)) {
                this.orders = JSON.parse(fs.readFileSync(this.ordersPath, "utf-8"));
            } else {
                this.orders = [];
                this.saveOrders();
            }
        } catch (e) {
            console.error("Error loading orders db:", e);
            this.orders = [];
        }

        try {
            if (fs.existsSync(this.reviewsPath)) {
                this.reviews = JSON.parse(fs.readFileSync(this.reviewsPath, "utf-8"));
            } else {
                this.reviews = [];
                this.saveReviews();
            }
        } catch (e) {
            console.error("Error loading reviews db:", e);
            this.reviews = [];
        }
    }

    private saveProducts() {
        try {
            fs.writeFileSync(this.productsPath, JSON.stringify(this.products, null, 2), "utf-8");
        } catch (e) {
            console.error("Error saving products:", e);
        }
    }

    private saveOrders() {
        try {
            fs.writeFileSync(this.ordersPath, JSON.stringify(this.orders, null, 2), "utf-8");
        } catch (e) {
            console.error("Error saving orders:", e);
        }
    }

    private saveReviews() {
        try {
            fs.writeFileSync(this.reviewsPath, JSON.stringify(this.reviews, null, 2), "utf-8");
        } catch (e) {
            console.error("Error saving reviews:", e);
        }
    }

    serialize(callback: () => void) {
        callback();
    }

    run(sql: string, params?: any | any[], callback?: (err: Error | null, result?: any) => void) {
        if (typeof params === "function") {
            callback = params;
            params = [];
        } else if (!params) {
            params = [];
        } else if (!Array.isArray(params)) {
            params = [params];
        }

        sql = sql.trim().replace(/\s+/g, " ");

        try {
            if (sql.startsWith("CREATE TABLE")) {
                if (callback) callback(null);
                return;
            }

            if (sql.startsWith("INSERT INTO products")) {
                const name = params[0];
                const description = params[1];
                const price = Number(params[2]);
                const category = params[3];
                const image = params[4];

                const nextId = this.products.length > 0 ? Math.max(...this.products.map(p => p.id)) + 1 : 1;
                const newProduct: Product = {
                    id: nextId,
                    name,
                    description,
                    price,
                    category,
                    image,
                    created_at: new Date().toISOString()
                };

                this.products.push(newProduct);
                this.saveProducts();

                if (callback) {
                    const self = { lastID: nextId, changes: 1 };
                    callback.call(self, null);
                }
                return;
            }

            if (sql.startsWith("INSERT INTO orders")) {
                const id = params[0];
                const customer_name = params[1];
                const customer_phone = params[2];
                const customer_address = params[3];
                const product_id = params[4] ? Number(params[4]) : null;
                const product_name = params[5];
                const product_price = Number(params[6]);

                const newOrder: Order = {
                    id,
                    customer_name,
                    customer_phone,
                    customer_address,
                    product_id,
                    product_name,
                    product_price,
                    payment_status: "Pending",
                    order_status: "Pending",
                    created_at: new Date().toISOString()
                };

                this.orders.push(newOrder);
                this.saveOrders();

                if (callback) {
                    callback.call({ lastID: id, changes: 1 }, null);
                }
                return;
            }

            if (sql.startsWith("UPDATE products SET")) {
                if (params.length === 6) {
                    const [name, price, category, description, image, id] = params;
                    const pIndex = this.products.findIndex(p => p.id === Number(id));
                    if (pIndex !== -1) {
                        this.products[pIndex] = {
                            ...this.products[pIndex],
                            name,
                            price: Number(price),
                            category,
                            description,
                            image
                        };
                        this.saveProducts();
                    }
                } else if (params.length === 5) {
                    const [name, price, category, description, id] = params;
                    const pIndex = this.products.findIndex(p => p.id === Number(id));
                    if (pIndex !== -1) {
                        this.products[pIndex] = {
                            ...this.products[pIndex],
                            name,
                            price: Number(price),
                            category,
                            description
                        };
                        this.saveProducts();
                    }
                }

                if (callback) {
                    callback.call({ changes: 1 }, null);
                }
                return;
            }

            if (sql.includes("UPDATE orders SET payment_status")) {
                const [payment_status, id] = params;
                const oIndex = this.orders.findIndex(o => o.id === String(id));
                if (oIndex !== -1) {
                    this.orders[oIndex].payment_status = payment_status;
                    this.saveOrders();
                }

                if (callback) {
                    callback.call({ changes: 1 }, null);
                }
                return;
            }

            if (sql.includes("UPDATE orders SET order_status")) {
                const [order_status, id] = params;
                const oIndex = this.orders.findIndex(o => o.id === String(id));
                if (oIndex !== -1) {
                    this.orders[oIndex].order_status = order_status;
                    this.saveOrders();
                }

                if (callback) {
                    callback.call({ changes: 1 }, null);
                }
                return;
            }

            if (sql.startsWith("DELETE FROM products")) {
                const id = params[0];
                this.products = this.products.filter(p => p.id !== Number(id));
                this.saveProducts();

                if (callback) {
                    callback.call({ changes: 1 }, null);
                }
                return;
            }

            if (sql.startsWith("INSERT INTO reviews")) {
                const product_id = Number(params[0]);
                const customer_name = params[1] || "Anonymous";
                const rating = Number(params[2] || 5);
                const comment = params[3] || "";

                const nextId = this.reviews.length > 0 ? Math.max(...this.reviews.map(r => r.id)) + 1 : 1;
                const newReview: Review = {
                    id: nextId,
                    product_id,
                    customer_name,
                    rating,
                    comment,
                    created_at: new Date().toISOString()
                };

                this.reviews.push(newReview);
                this.saveReviews();

                if (callback) {
                    callback.call({ lastID: nextId, changes: 1 }, null);
                }
                return;
            }

            console.log("Unhandled db.run: ", sql, params);
            if (callback) callback(null);
        } catch (e: any) {
            console.error("Database run error:", e);
            if (callback) callback(e);
        }
    }

    get(sql: string, params?: any | any[], callback?: (err: Error | null, row?: any) => void) {
        if (typeof params === "function") {
            callback = params;
            params = [];
        } else if (!params) {
            params = [];
        } else if (!Array.isArray(params)) {
            params = [params];
        }

        sql = sql.trim().replace(/\s+/g, " ");

        try {
            if (sql.includes("SELECT COUNT(*) as count FROM products")) {
                if (callback) {
                    callback(null, { count: this.products.length });
                }
                return;
            }

            if (sql.includes("FROM orders WHERE id = ?")) {
                const id = String(params[0]);
                const order = this.orders.find(o => o.id.toUpperCase() === id.toUpperCase());
                if (callback) {
                    callback(null, order || null);
                }
                return;
            }

            if (sql.includes("FROM products WHERE id = ?")) {
                const id = Number(params[0]);
                const product = this.products.find(p => p.id === id);
                if (callback) {
                    callback(null, product || null);
                }
                return;
            }

            if (sql.includes("SELECT payment_status FROM orders WHERE id = ?")) {
                const id = String(params[0]);
                const order = this.orders.find(o => o.id.toUpperCase() === id.toUpperCase());
                if (callback) {
                    callback(null, order ? { payment_status: order.payment_status } : null);
                }
                return;
            }

            console.log("Unhandled db.get:", sql, params);
            if (callback) callback(null, null);
        } catch (e: any) {
            console.error("Database get error:", e);
            if (callback) callback(e);
        }
    }

    all(sql: string, params?: any | any[], callback?: (err: Error | null, rows?: any[]) => void) {
        if (typeof params === "function") {
            callback = params;
            params = [];
        } else if (!params) {
            params = [];
        } else if (!Array.isArray(params)) {
            params = [params];
        }

        sql = sql.trim().replace(/\s+/g, " ");

        try {
            if (sql.includes("LIMIT 4")) {
                const result = [...this.products]
                    .sort((a, b) => b.id - a.id)
                    .slice(0, 4);
                if (callback) callback(null, result);
                return;
            }

            if (sql.startsWith("SELECT * FROM products ORDER BY id DESC")) {
                const result = [...this.products].sort((a, b) => b.id - a.id);
                if (callback) callback(null, result);
                return;
            }

            if (sql.startsWith("SELECT * FROM orders ORDER BY created_at DESC")) {
                const result = [...this.orders].sort((a, b) => {
                    return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
                });
                if (callback) callback(null, result);
                return;
            }

            if (sql.startsWith("SELECT * FROM products WHERE 1=1")) {
                let filtered = [...this.products];
                let paramIndex = 0;
                
                if (sql.includes("name LIKE ?")) {
                    const searchPattern = String(params[paramIndex++]).replace(/%/g, "").toLowerCase();
                    filtered = filtered.filter(p => 
                        p.name.toLowerCase().includes(searchPattern) || 
                        p.description.toLowerCase().includes(searchPattern)
                    );
                }

                if (sql.includes("category = ?")) {
                    const categoryValue = String(params[paramIndex++]);
                    filtered = filtered.filter(p => p.category === categoryValue);
                }

                if (sql.includes("ORDER BY price ASC")) {
                    filtered.sort((a, b) => a.price - b.price);
                } else if (sql.includes("ORDER BY price DESC")) {
                    filtered.sort((a, b) => b.price - a.price);
                } else {
                    filtered.sort((a, b) => b.id - a.id);
                }

                if (callback) callback(null, filtered);
                return;
            }

            if (sql.includes("FROM reviews")) {
                let filtered = [...this.reviews];
                if (sql.includes("product_id = ?")) {
                    const prodId = Number(params[0]);
                    filtered = filtered.filter(r => r.product_id === prodId);
                }
                filtered.sort((a, b) => b.id - a.id);
                if (callback) callback(null, filtered);
                return;
            }

            console.log("Unhandled db.all:", sql, params);
            if (callback) callback(null, []);
        } catch (e: any) {
            console.error("Database all error:", e);
            if (callback) callback(e);
        }
    }

    prepare(sql: string) {
        return new Statement(sql, this);
    }

    close(callback?: (err: Error | null) => void) {
        if (callback) callback(null);
    }
}
