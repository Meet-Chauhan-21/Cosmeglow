/** Case-insensitive "contains" filter for text typed by a user (special characters are matched literally). */
const containsText = (text) => ({
  $regex: String(text).trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'),
  $options: 'i'
});

module.exports = { containsText };
