import mongoose from "mongoose";
import dotenv from "dotenv";

import connectDB from "../config/db.js";
import Category from "../models/Category.js";

dotenv.config();

const categories = [{
        name: "Vegetables",
        slug: "vegetables",
        description: "Fresh vegetables for everyday cooking",
        icon: "🥦",
        image: "veg_tomatoes.png",
    },
    {
        name: "Fruits",
        slug: "fruits",
        description: "Fresh seasonal fruits",
        icon: "🍎",
        image: "Fruit_apples.png",
    },
    {
        name: "Rice & Grains",
        slug: "rice-and-grains",
        description: "Rice, wheat and other grains",
        icon: "🌾",
        image: "rice_basmati.png",
    },
    {
        name: "Pulses & Lentils",
        slug: "pulses-and-lentils",
        description: "Fresh pulses and lentils",
        icon: "🫘",
        image: "grocery_red_lentils.png",
    },
    {
        name: "Cooking Oils",
        slug: "cooking-oils",
        description: "Cooking oils for daily use",
        icon: "🫒",
        image: "grocery_cooking_oil.png",
    },
    {
        name: "Spices & Masalas",
        slug: "spices-and-masalas",
        description: "Indian spices and masalas",
        icon: "🌶️",
        image: "spice_turmeric_powder.png",
    },
    {
        name: "Dairy & Eggs",
        slug: "dairy-and-eggs",
        description: "Milk, dairy products and eggs",
        icon: "🥛",
        image: "dairy_milk.png",
    },
    {
        name: "Bakery & Snacks",
        slug: "bakery-and-snacks",
        description: "Fresh bakery products and snacks",
        icon: "🥖",
        image: "bakery_baguette.png",
    },
    {
        name: "Snacks & Namkeen",
        slug: "snacks-and-namkeen",
        description: "Snacks, namkeen and savory treats",
        icon: "🍿",
        image: "snack_popcorn.png",
    },
    {
        name: "Beverages",
        slug: "beverages",
        description: "Drinks, juices and beverages",
        icon: "🧃",
        image: "juice_mango_juice.png",
    },
    {
        name: "Personal Care",
        slug: "personal-care",
        description: "Personal care and hygiene products",
        icon: "🧴",
        image: "full_cat1.png",
    },
    {
        name: "Household Care",
        slug: "household-care",
        description: "Household cleaning and care products",
        icon: "🧹",
        image: "full_cat2.png",
    },
    {
        name: "Baby Care",
        slug: "baby-care",
        description: "Baby care essentials",
        icon: "🍼",
        image: "full_cat3.png",
    },
    {
        name: "Pet Care",
        slug: "pet-care",
        description: "Food and care products for pets",
        icon: "🐾",
        image: "full_cat4.png",
    },
    {
        name: "Organic & Natural",
        slug: "organic-and-natural",
        description: "Organic and natural products",
        icon: "🌱",
        image: "veg_spinach.png",
    },
    {
        name: "Frozen Foods",
        slug: "frozen-foods",
        description: "Frozen grocery products",
        icon: "🧊",
        image: "frozen_mixed_vegetables.png",
    },
    {
        name: "Ready to Eat",
        slug: "ready-to-eat",
        description: "Ready to eat food products",
        icon: "🍱",
        image: "full_cat5.png",
    },
    {
        name: "Sweets & Chocolates",
        slug: "sweets-and-chocolates",
        description: "Sweets, chocolates and desserts",
        icon: "🍫",
        image: "dessert_gulab_jamun.png",
    },
    {
        name: "Kitchen Essentials",
        slug: "kitchen-essentials",
        description: "Essential kitchen products",
        icon: "🍽️",
        image: "category_img3.png",
    },
    {
        name: "Health & Wellness",
        slug: "health-and-wellness",
        description: "Health and wellness essentials",
        icon: "💚",
        image: "full_cat12.png",
    },
];

const restoreCategories = async() => {
    try {
        await connectDB();

        const operations = categories.map((category, index) => ({
            updateOne: {
                filter: { slug: category.slug },
                update: {
                    $set: {
                        name: category.name,
                        slug: category.slug,
                        description: category.description,
                        icon: category.icon,
                        image: `/uploads/categories/${category.image}`,
                        sortOrder: index + 1,
                        isActive: true,
                    },
                    $setOnInsert: {
                        parentCategory: null,
                        isFeatured: false,
                        createdBy: null,
                    },
                },
                upsert: true,
            },
        }));

        const result = await Category.bulkWrite(operations);

        console.log("Category restoration completed!");
        console.log("Categories prepared:", categories.length);
        console.log("Inserted:", result.upsertedCount);
        console.log("Updated:", result.modifiedCount);

    } catch (error) {
        console.error("Category restoration failed:", error.message);
    } finally {
        await mongoose.disconnect();
        process.exit(0);
    }
};

restoreCategories();