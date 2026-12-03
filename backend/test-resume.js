
const fs = require("fs");

async function testResume() {
  try {
    const filePath = process.argv[2];

    if (!filePath || !fs.existsSync(filePath)) {
      throw new Error("PDF file not found. Check the file path.");
    }

    const form = new FormData();

    const file = new Blob(
      [fs.readFileSync(filePath)],
      { type: "application/pdf" }
    );

    form.append("resume", file, "resume.pdf");

    const response = await fetch(
      "http://localhost:5000/api/resume/parse",
      {
        method: "POST",
        body: form,
      }
    );

    const responseText = await response.text();

    console.log("Status:", response.status);
    console.log("Content Type:", response.headers.get("content-type"));
    console.log("Server Response:", responseText);

    if (!response.ok) {
      console.log("Upload request failed.");
      return;
    }

    const result = JSON.parse(responseText);

    if (result.success) {
      console.log("\nPDF READ SUCCESSFULLY!");
      console.log("File:", result.fileName);
      console.log("Pages:", result.totalPages);
      console.log("Characters:", result.characterCount);
      console.log("\nExtracted Resume Text:\n");
      console.log(result.resumeText);
    }
  } catch (error) {
    console.error("Test failed:", error.message);
  }
}

testResume();
