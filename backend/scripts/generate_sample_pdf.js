const fs = require('fs');
const PDFDocument = require('pdfkit');

const out = fs.createWriteStream(__dirname + '/../../sample_resume.pdf');
const doc = new PDFDocument();
doc.pipe(out);

doc.fontSize(20).text('Name: Alice Developer', { underline: true });
doc.moveDown();

doc.fontSize(12).text('Email: alice.developer@example.com');
doc.text('Phone: +1 555 123 4567');
doc.moveDown();

doc.text('Summary: Experienced software engineer with 5+ years building web applications using JavaScript, Node.js, React, and MongoDB.');
doc.moveDown();

doc.text('Skills: JavaScript, Node.js, React, MongoDB, Docker, AWS');

doc.moveDown();

doc.text('Experience:');
doc.text('- Senior Developer at ExampleCorp (2021-2025) - built scalable APIs and microservices');
doc.text('- Developer at WebStudio (2018-2021) - full-stack web development');

doc.end();

out.on('finish', () => console.log('sample_resume.pdf created'));
