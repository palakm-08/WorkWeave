const mongoose = require('mongoose');
const bcrypt = require('bcrypt');

const userSchema = new mongoose.Schema({
    username: {
        type : String,
        required : true,
        unique : true,
        trim : true,
        minlength : 5,
        maxlength : 20
    },

    user_email : {
        type : String,
        required : true,
        unique : true,
        trim : true,
        lowercase : true,
        match : [/^[^\s@]+@[^\s@]+\.[^\s@]+$/, 'Please fill a valid email address']
    },

    user_password :{
        type : String,
        required : true,
        minlength : 8,
        select : false
    }

}, {timestamps : true});

userSchema.pre('save', async function(){

    if(!this.isModified('user_password')){
        return;
    }

    const salt = await bcrypt.genSalt(10);

    this.user_password = await bcrypt.hash(this.user_password, salt);
});

userSchema.methods.comparePassword = async function(enter_password){
    return await bcrypt.compare(enter_password, this.user_password);
};

const User = mongoose.model('User', userSchema);
module.exports = User;