const SCHOOL_EMAIL_PATTERN = /^[^\s@]+@dsm\.hs\.kr$/i;

function isSchoolEmail(email) {
    return typeof email === "string" && SCHOOL_EMAIL_PATTERN.test(email.trim());
}

module.exports = { isSchoolEmail };
