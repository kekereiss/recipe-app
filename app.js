let editingId = null;
let imageBase64 = null;

/* INGREDIENTES CON CANTIDAD SEPARADA */

function addIngredientField(quantity = "", name = "") {

  const row = document.createElement("div");
  row.className = "ingredient-row";

  const qty = document.createElement("input");
  qty.placeholder = "Cantidad";
  qty.value = quantity;

  const nameInput = document.createElement("input");
  nameInput.placeholder = "Ingrediente";
  nameInput.value = name;

  row.appendChild(qty);
  row.appendChild(nameInput);

  document.getElementById("ingredientsContainer").appendChild(row);
}

/* IMAGEN BASE64 */

imageInput.addEventListener("change", function () {
  const file = this.files[0];
  const reader = new FileReader();

  reader.onload = function () {
    imageBase64 = reader.result;
    previewImage.src = imageBase64;
    previewImage.classList.remove("hidden");
  };

  if (file) reader.readAsDataURL(file);
});

/* IMPORTACIÓN INTELIGENTE MEJORADA */

async function importRecipe() {
  const url = importUrl.value;

  const response = await fetch("https://TU_PROJECT.supabase.co/functions/v1/import-recipe", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ url })
  });

  const data = await response.json();

  if (!data.name) {
    alert("No se pudo reconocer receta estructurada");
    return;
  }

  title.value = data.name;
  description.value = data.description || "";
  prepTime.value = extractMinutes(data.prepTime);
  cookTime.value = extractMinutes(data.cookTime);

  ingredientsContainer.innerHTML = "";

  data.recipeIngredient?.forEach(ing => {
    const parsed = parseIngredient(ing);
    addIngredientField(parsed.quantity, parsed.name);
  });

  stepsContainer.innerHTML = "";
  data.recipeInstructions?.forEach(step => {
    addStepField(step.text || step);
  });

  if (data.image) {
    imageBase64 = data.image;
    previewImage.src = imageBase64;
    previewImage.classList.remove("hidden");
  }
}

/* GUARDAR */

async function saveRecipe() {

  const tagsArray = tags.value.split(",").map(t => t.trim());

  const recipe = {
  title: title.value,
  description: description.value,
  prep_time: prepTime.value,
  cook_time: cookTime.value,
  servings: servings.value,
  category: category.value,
  tags: tags.value ? tags.value.split(",").map(t => t.trim()) : [],
  image_url: imageBase64
};


  let result;

  if (editingId) {
    result = await supabaseClient.from("recipes")
      .update(recipe)
      .eq("id", editingId)
      .select();
  } else {
    result = await supabaseClient.from("recipes")
      .insert([recipe])
      .select();
  }

  const recipeId = editingId || result.data[0].id;

  await supabaseClient.from("ingredients").delete().eq("recipe_id", recipeId);
  await supabaseClient.from("steps").delete().eq("recipe_id", recipeId);

  const rows = document.querySelectorAll(".ingredient-row");

for (let row of rows) {

  const inputs = row.querySelectorAll("input");

  await supabaseClient.from("ingredients").insert([{
    recipe_id: recipeId,
    quantity: inputs[0].value,
    name: inputs[1].value
  }]);
}


  const steps = document.querySelectorAll("#stepsContainer textarea");
  let n = 1;

  for (let s of steps) {
    await supabaseClient.from("steps").insert([{
      recipe_id: recipeId,
      step_number: n,
      instruction: s.value
    }]);
    n++;
  }

  editingId = null;
  showSection("list");
}

/* BACKUP AUTOMÁTICO JSON */

async function exportBackup() {

  const { data: recipes } = await supabaseClient.from("recipes").select("*");
  const { data: ingredients } = await supabaseClient.from("ingredients").select("*");
  const { data: steps } = await supabaseClient.from("steps").select("*");

  const backup = { recipes, ingredients, steps };

  const blob = new Blob([JSON.stringify(backup)], { type: "application/json" });
  const url = URL.createObjectURL(blob);

  const a = document.createElement("a");
  a.href = url;
  a.download = "backup_recetas.json";
  a.click();
}


document.getElementById("imageInput")?.addEventListener("change", function () {
  const file = this.files[0];
  if (!file) return;

  const reader = new FileReader();
  reader.onload = function () {
    imageBase64 = reader.result;
    document.getElementById("previewImage").src = imageBase64;
    document.getElementById("previewImage").classList.remove("hidden");
  };
  reader.readAsDataURL(file);
});
